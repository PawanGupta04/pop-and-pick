const RAZORPAY_SCRIPT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

export function loadRazorpayCheckoutScript() {
  return new Promise((resolve, reject) => {
    if (typeof window !== 'undefined' && window.Razorpay) {
      resolve(window.Razorpay);
      return;
    }

    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener('load', () => {
        if (window.Razorpay) resolve(window.Razorpay);
        else reject(new Error('Razorpay SDK failed to initialize.'));
      });
      existing.addEventListener('error', () =>
        reject(new Error('Failed to load Razorpay Checkout script.'))
      );
      return;
    }

    const script = document.createElement('script');
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        reject(new Error('Razorpay SDK loaded but window.Razorpay is unavailable.'));
      }
    };
    script.onerror = () => {
      reject(new Error('Unable to load Razorpay Checkout gateway. Check your internet connection.'));
    };
    document.body.appendChild(script);
  });
}
