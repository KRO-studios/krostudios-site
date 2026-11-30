/* A same-origin frame keeps automatic Google listeners off the public pages. */
(() => {
  'use strict';
  if (window.parent === window) return;
  let stream, page;
  function gtag() { window.dataLayer.push(arguments); }
  function record(event) {
    gtag('event', event.name, {...event.fields, ...page, send_to:stream});
  }
  window.addEventListener('message', message => {
    if (message.origin !== location.origin || message.source !== window.parent) return;
    const data = message.data;
    if (data?.type === 'kro.analytics.event' && stream) {
      record(data.event);
      return;
    }
    if (data?.type !== 'kro.analytics.start' || stream || !/^G-[A-Z0-9]+$/.test(data.measurementId)) return;
    stream = data.measurementId;
    page = data.pageDetails;
    window.dataLayer = [];
    const config = {
      ...page, send_page_view:false, cookie_prefix:data.cookiePrefix,
      cookie_domain:'krostudios.com', cookie_path:'/',
      allow_google_signals:false, allow_ad_personalization_signals:false
    };
    gtag('consent', 'default', {
      analytics_storage:'granted', ad_storage:'denied', ad_user_data:'denied', ad_personalization:'denied'
    });
    // Apply the page settings before initialization as well as to the stream.
    gtag('set', config);
    gtag('js', new Date());
    gtag('config', stream, config);
    for (const event of data.events) record(event);
    const script = document.createElement('script');
    script.async = true;
    script.referrerPolicy = 'no-referrer';
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + stream;
    document.head.append(script);
  });
})();
