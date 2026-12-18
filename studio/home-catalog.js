/* Homepage asset paths are document-relative; preserve the immutable real catalog. */
(() => {
  'use strict';
  const source=window.KROCatalog,prefix=document.body.dataset.assetBase||'';
  if(!source||!prefix)return;
  const apps={};
  const appleIds={kino:'6812753192',tanakh:'6797598421'};
  const playPackages={kino:'com.krostudios.sovietkino',tanakh:'com.krostudios.tanakh_quiz'};
  const covers={
    kino:['chess','harbor','pluk','office','badges'].map(name=>prefix+'assets/kino-covers/'+name+'.webp'),
    echo:['01-poker-face','02-echo-chamber','03-ice-disco','04-game-night','05-midnight-snack'].map(name=>prefix+'assets/blabflip-covers/'+name+'.webp'),
    tanakh:['01-david','02-daniel','03-sea','04-lamp','05-tiles'].map(name=>prefix+'assets/tanakh-covers/'+name+'.webp'),
    beer:['01-taproom-friends','02-seaside-lager','03-patio-toast','04-the-window-seat','05-after-hours'].map(name=>prefix+'assets/beer-covers/'+name+'.webp')
  };
  for(const key of source.order){
    const app=source.apps[key];
    const playListing=app.url.startsWith('https://play.google.com/');
    const gallery=(window.KROStoreGallery?.apps?.[key]?.images||[]).filter(image=>!app.shots.includes(image.path)&&!app.shots.includes(image.representedBy));
    const shots=[...app.shots,...gallery.map(image=>image.path)];
    const fallbacks=[...app.fallbacks,...gallery.map((_,index)=>`assets/gallery-phones/${key}-${index+app.shots.length}.webp`)];
    apps[key]=Object.freeze({...app,
      icon:prefix+app.icon,
      coverUrl:covers[key]?.[0]||null,
      coverUrls:Object.freeze(covers[key]||[]),
      shuffleCovers:key==='beer'||key==='echo',
      appStoreUrl:appleIds[key]?'https://apps.apple.com/app/id'+appleIds[key]:null,
      googlePlayUrl:playPackages[key]?'https://play.google.com/store/apps/details?id='+playPackages[key]:(playListing?app.url:null),
      websiteUrl:app.websiteUrl||(playListing?null:app.url),
      shots:Object.freeze(shots.map(path=>prefix+path)),
      fallbacks:Object.freeze(fallbacks.map(path=>prefix+path))
    });
  }
  window.KROCatalog=Object.freeze({...source,apps:Object.freeze(apps)});
})();
