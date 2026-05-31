/**
 * Loom Indica — Checkout Script
 * Address management, coupon, Razorpay integration, order placement
 */

const LoomCheckout = (() => {
  let cart = null;
  let addresses = [];
  let selectedAddressId = null;
  let couponDiscount = 0;
  let razorpayOrderId = null;

  async function init() {
    // Auth gate
    if (!LoomAuth.requireAuth('checkout.html')) return;

    await Promise.all([loadCart(), loadAddresses()]);
    bindCoupon();
    bindPlaceOrder();
    bindAddAddress();
  }

  // ─── LOAD CART ────────────────────────────────────────────────────────────
  async function loadCart() {
    cart = await LoomCart.getCart();
    const items = cart?.items || [];

    if (!items.length) {
      document.getElementById('loom-checkout-items')?.closest('.row')
        ?.insertAdjacentHTML('beforebegin', `
          <div class="loom-empty-state">
            <i class="ri-shopping-cart-line"></i>
            <p>Your cart is empty.</p>
            <a href="shop.html" class="btn btn-cart btn-sm">Go Shopping</a>
          </div>`);
      return;
    }

    const el = document.getElementById('loom-checkout-items');
    if (el) el.innerHTML = items.map(item => `
      <div class="checkout-item d-flex gap-3 align-items-center py-3 border-bottom">
        <img src="${item.image}" alt="${item.product_name}" style="width:72px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--loom-border)">
        <div class="flex-grow-1">
          <p class="mb-0 fw-600" style="font-size:14px">${item.product_name}</p>
          <small class="text-muted">${[item.size, item.color].filter(Boolean).join(' · ')}</small>
          <div class="d-flex justify-content-between align-items-center mt-1">
            <small class="text-muted">Qty: ${item.quantity}</small>
            <strong style="color:var(--loom-primary)">${LoomUtils.formatPrice(item.subtotal || item.price * item.quantity)}</strong>
          </div>
        </div>
      </div>`).join('');

    renderOrderSummary();
  }

  function renderOrderSummary() {
    const items    = cart?.items || [];
    const subtotal = items.reduce((s, i) => s + (parseFloat(i.subtotal || i.price * i.quantity)), 0);
    const shipping = subtotal >= 1499 ? 0 : 99;
    const discount = couponDiscount || parseFloat(cart?.discount || 0);
    const total    = subtotal + shipping - discount;

    setEl('loom-subtotal',   LoomUtils.formatPrice(subtotal));
    setEl('loom-shipping',   shipping === 0 ? 'FREE' : LoomUtils.formatPrice(shipping));
    setEl('loom-discount',   discount > 0 ? `-${LoomUtils.formatPrice(discount)}` : '—');
    setEl('loom-order-total',LoomUtils.formatPrice(total));
    setEl('loom-razorpay-amount', LoomUtils.formatPrice(total));

    // Store for Razorpay
    window._loomCheckoutTotal = total;
  }

  // ─── ADDRESSES ────────────────────────────────────────────────────────────
  async function loadAddresses() {
    addresses = await LoomAPI.Checkout.getAddresses().catch(() => []) || [];
    renderAddresses();
  }

  function renderAddresses() {
    const el = document.getElementById('loom-address-list');
    if (!el) return;

    if (!addresses.length) {
      el.innerHTML = '<p class="text-muted" style="font-size:14px">No saved addresses. Add one below.</p>';
      return;
    }

    el.innerHTML = addresses.map((addr, i) => `
      <div class="address-card ${addr.is_default || i === 0 ? 'selected' : ''}" data-id="${addr.id}"
           onclick="LoomCheckout.selectAddress(${addr.id}, this)"
           style="border:2px solid ${addr.is_default || i === 0 ? 'var(--loom-primary)' : 'var(--loom-border)'};
                  border-radius:10px;padding:16px;cursor:pointer;transition:all .2s;margin-bottom:12px">
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <strong style="font-size:14px">${addr.name}</strong>
            ${addr.is_default ? '<span class="badge ms-2" style="background:var(--loom-primary);font-size:10px">Default</span>' : ''}
            <p class="mb-0 text-muted" style="font-size:13px;margin-top:4px">
              ${addr.line1}${addr.line2 ? ', ' + addr.line2 : ''}<br>
              ${addr.city}, ${addr.state} — ${addr.pincode}<br>
              📱 ${addr.phone}
            </p>
          </div>
          <input type="radio" name="loom-address" value="${addr.id}" ${addr.is_default || i === 0 ? 'checked' : ''}
                 style="accent-color:var(--loom-primary);width:18px;height:18px;margin-top:4px">
        </div>
      </div>`).join('');

    // Select default
    selectedAddressId = addresses.find(a => a.is_default)?.id || addresses[0]?.id;
  }

  function selectAddress(id, card) {
    selectedAddressId = id;
    document.querySelectorAll('.address-card').forEach(c => {
      c.style.borderColor = c.dataset.id == id ? 'var(--loom-primary)' : 'var(--loom-border)';
    });
  }

  // ─── ADD ADDRESS ──────────────────────────────────────────────────────────
  function bindAddAddress() {
    document.getElementById('loom-add-address-form')?.addEventListener('submit', async e => {
      e.preventDefault();
      const form = e.target;
      const data = {
        name:       form.querySelector('[name="name"]').value,
        phone:      form.querySelector('[name="phone"]').value,
        line1:      form.querySelector('[name="line1"]').value,
        line2:      form.querySelector('[name="line2"]').value,
        city:       form.querySelector('[name="city"]').value,
        state:      form.querySelector('[name="state"]').value,
        pincode:    form.querySelector('[name="pincode"]').value,
        is_default: form.querySelector('[name="is_default"]')?.checked || false,
      };
      try {
        const newAddr = await LoomAPI.Checkout.addAddress(data);
        console.log(newAddr.data, 'newAddr');
        console.log(addresses);
        console.log(typeof addresses);
        console.log(Array.isArray(addresses));
        addresses.push(newAddr.data);
        renderAddresses();  
        form.reset();
        bootstrap.Modal.getInstance(document.getElementById('addAddressModal'))?.hide();
        LoomUtils.showToast('Address saved!', 'success');
      } catch (error) { console.error(error); LoomUtils.showToast('Failed to save address', 'error'); }
    });
  }

  // ─── COUPON ───────────────────────────────────────────────────────────────
  function bindCoupon() {
    document.getElementById('loom-apply-coupon')?.addEventListener('click', async () => {
      const code = document.getElementById('loom-coupon-input')?.value?.trim();
      if (!code) return;
      const btn = document.getElementById('loom-apply-coupon');
      btn.disabled = true; btn.textContent = '...';
      try {
        const res = await LoomAPI.Coupons.validate(code, window._loomCheckoutTotal);
        if (res?.valid) {
          couponDiscount = res.discount_type === 'percent'
            ? (window._loomCheckoutTotal * res.discount_value / 100)
            : res.discount_value;
          LoomUtils.showToast(`Coupon applied! You save ${LoomUtils.formatPrice(couponDiscount)}`, 'success');
          renderOrderSummary();
        } else {
          LoomUtils.showToast(res?.message || 'Invalid coupon', 'error');
        }
      } catch { LoomUtils.showToast('Failed to apply coupon', 'error'); }
      finally { btn.disabled = false; btn.textContent = 'Apply'; }
    });
  }

  // ─── PLACE ORDER + RAZORPAY ───────────────────────────────────────────────
  function bindPlaceOrder() {
    document.getElementById('loom-place-order-btn')?.addEventListener('click', async () => {
      if (!selectedAddressId) { LoomUtils.showToast('Please select a delivery address', 'warning'); return; }
      const payMethod = document.querySelector('input[name="payment-method"]:checked')?.value || 'razorpay';
      if (payMethod === 'cod') { placeOrderCOD(); return; }
      await initRazorpay();
    });
  }

  async function initRazorpay() {
    const btn = document.getElementById('loom-place-order-btn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Preparing payment...';
    try {
      const rzData = await LoomAPI.Checkout.initRazorpay({
        address_id: selectedAddressId,
        coupon_code: document.getElementById('loom-coupon-input')?.value || undefined,
      });
      openRazorpay(rzData);
    } catch { LoomUtils.showToast('Failed to initiate payment. Try again.', 'error'); }
    finally { btn.disabled = false; btn.innerHTML = '<i class="ri-shield-check-line me-2"></i>Place Order'; }
  }

  function openRazorpay(rzData) {
    const options = {
      key:          rzData.key_id,
      amount:       rzData.amount,
      currency:     rzData.currency || 'INR',
      name:         'Loom Indica',
      description:  'Handwoven Indian Clothing',
      order_id:     rzData.razorpay_order_id,
      image:        '../assets/images/logo/loom-logo.jpg',
      prefill:      { name: LoomAuth.getUser()?.first_name, email: LoomAuth.getUser()?.email },
      theme:        { color: '#3D2B6B' },
      handler: async (response) => {
        try {
          const order = await LoomAPI.Checkout.verifyPayment({
            razorpay_payment_id:  response.razorpay_payment_id,
            razorpay_order_id:    response.razorpay_order_id,
            razorpay_signature:   response.razorpay_signature,
          });
          LoomCache.remove('cart');
          window.location.href = `order-success.html?order_id=${order.data.order_id}`;
        } catch { LoomUtils.showToast('Payment verification failed. Contact support.', 'error'); }
      },
      modal: { ondismiss: () => LoomUtils.showToast('Payment cancelled', 'info') },
    };
    // new Razorpay(options).open();
    const rzp = new Razorpay(options);

    rzp.on('payment.failed', function (response) {
      console.error('Razorpay Error:', response.error);

      LoomUtils.showToast(
        response.error.description || 'Payment failed',
        'error'
      );
    });

    rzp.open();
  }

  async function placeOrderCOD() {
    const btn = document.getElementById('loom-place-order-btn');
    btn.disabled = true; btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Placing order...';
    try {
      const order = await LoomAPI.Orders.place({
        address_id: selectedAddressId,
        payment_method: 'cod',
        coupon_code: document.getElementById('loom-coupon-input')?.value || undefined,
      });
      LoomCache.remove('cart');
      window.location.href = `order-success.html?order_id=${order.data.order_id}`;
    } catch { LoomUtils.showToast('Order failed. Please try again.', 'error'); }
    finally { btn.disabled = false; btn.innerHTML = '<i class="ri-shield-check-line me-2"></i>Place Order'; }
  }

  function setEl(id, val) { const el = document.getElementById(id); if (el) el.textContent = val; }

  return { init, selectAddress };
})();

window.LoomCheckout = LoomCheckout;
document.addEventListener('DOMContentLoaded', () => LoomCheckout.init());
