(() => {
  'use strict';
  const themes = [
    ['sky','Mây trắng','☁'],
    ['night','Đêm sao','☾'],
    ['forest','Vườn xanh','♧'],
    ['ocean','Sóng biển','≈'],
    ['bloom','Hồng hoa','✿']
  ];
  const {el} = window.LQ.ui;
  let storageKey;
  function apply(id) {
    document.documentElement.dataset.theme = id;
    const color = getComputedStyle(document.documentElement).getPropertyValue('--sidebar').trim();
    document.querySelector('meta[name="theme-color"]').content = color;
  }
  function init(user) {
    storageKey = 'lq-theme:' + user.id;
    let id;
    try { id = localStorage.getItem(storageKey); } catch {}
    apply(themes.some(([key]) => key === id) ? id : 'sky');
  }
  function picker() {
    const options = themes.map(([id,name,icon]) => el('button',{
      type:'button',class:'theme-option','data-palette':id,'aria-pressed':String(id === document.documentElement.dataset.theme),
      onclick:() => {
        apply(id);
        try { localStorage.setItem(storageKey,id); } catch {}
        options.forEach(option => option.setAttribute('aria-pressed',String(option.dataset.palette === id)));
      }
    },el('span',{class:'theme-preview','aria-hidden':true},icon),el('strong',{},name)));
    return el('div',{class:'theme-picker',role:'group','aria-label':'Chọn giao diện'},options);
  }
  window.LQ.theme = {init,picker};
})();

