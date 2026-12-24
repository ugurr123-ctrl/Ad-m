/** Keep touch navigation stable without blocking the normal single-finger scroll.
 * A component that implements its own pinch/crop can opt into those events with
 * data-step-gesture; it must transform its content rather than the page.
 */
export function installViewportGuard() {
  const coarse = matchMedia('(pointer: coarse)');
  const pageGesture = (event: Event) => !(event.target instanceof Element && event.target.closest('[data-step-gesture]'));
  const touch = (event: TouchEvent) => {
    if (event.touches.length > 1 && pageGesture(event) && event.cancelable) {
      event.preventDefault();
    }
  };
  const gesture = (event: Event) => {
    if (pageGesture(event) && event.cancelable) event.preventDefault();
  };
  const double = (event: MouseEvent) => {
    // Desktop mouse double-click and editable control selection are unaffected.
    if (coarse.matches && pageGesture(event) && !(event.target instanceof Element &&
        event.target.closest('input,textarea,select,[contenteditable]'))) {
      if (event.cancelable) event.preventDefault();
    }
  };
  document.addEventListener('touchstart', touch, { passive:false, capture:true });
  document.addEventListener('touchmove', touch, { passive:false, capture:true });
  for (const type of ['gesturestart','gesturechange','gestureend']) document.addEventListener(type, gesture, {passive:false,capture:true});
  document.addEventListener('dblclick', double, {capture:true});
  const vp = window.visualViewport;
  let frame = 0;
  let lastWidth = window.innerWidth;
  let idleHeight = vp?.height ?? window.innerHeight;
  const update = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const h = vp?.height ?? window.innerHeight;
      const y = vp?.offsetTop ?? 0;
      const layoutHeight = document.documentElement.clientHeight;
      const editing = document.activeElement instanceof Element &&
        document.activeElement.matches('input:not([type=button]):not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=true]');
      if (Math.abs(lastWidth - window.innerWidth) > 100) {
        lastWidth = window.innerWidth;
        idleHeight = h;
      } else if (!editing) {
        idleHeight = h;
      }
      const keyboard = editing && (Math.max(layoutHeight,idleHeight) - h > 125 || y > 80);
      document.documentElement.style.setProperty('--step-visible-height', h + 'px');
      document.documentElement.style.setProperty('--step-visible-top', y + 'px');
      document.documentElement.toggleAttribute('data-step-keyboard', keyboard);
    });
  };
  for (const ev of ['resize','scroll'] as const) vp?.addEventListener(ev, update);
  window.addEventListener('resize', update);
  document.addEventListener('focusin',update);
  document.addEventListener('focusout',update);
  update();
  return () => {
    document.removeEventListener('touchstart', touch, true);
    document.removeEventListener('touchmove', touch, true);
    for (const type of ['gesturestart','gesturechange','gestureend']) document.removeEventListener(type, gesture, true);
    document.removeEventListener('dblclick', double,true);
    for (const ev of ['resize','scroll'] as const) vp?.removeEventListener(ev, update);
    window.removeEventListener('resize',update);
    document.removeEventListener('focusin',update);
    document.removeEventListener('focusout',update);
    cancelAnimationFrame(frame);
  };
}
