(() => {
  'use strict';
  const themes = [
    ['sky','Mây trắng','Bầu trời trong và mây bồng bềnh'],
    ['night','Đêm sao','Nền tối, trăng non và trời sao'],
    ['forest','Vườn xanh','Tán cây trên nền xanh bạc hà'],
    ['ocean','Sóng biển','Những lớp sóng xanh trong'],
    ['bloom','Hồng hoa','Cánh hoa trên nền hồng dịu'],
    ['dusk','Hoàng hôn','Nắng cam sau dãy đồi'],
    ['lavender','Oải hương','Đồi tím và nắng nhạt'],
    ['frost','Tuyết đầu mùa','Núi tuyết trên nền xanh lạnh']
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
    const status = el('p',{class:'theme-current',role:'status'});
    function select(id) {
      for (const option of options) option.setAttribute('aria-pressed',String(option.dataset.palette === id));
      status.textContent = 'Đang dùng · ' + themes.find(([key]) => key === id)[1];
    }
    const options = themes.map(([id,name,description]) => el('button',{
      type:'button',class:'theme-option','data-palette':id,
      onclick:() => {
        apply(id);
        try { localStorage.setItem(storageKey,id); } catch {}
        select(id);
      }
    },el('span',{class:'theme-preview','aria-hidden':true}),
    el('span',{class:'theme-label'},el('strong',{},name),el('span',{class:'theme-check','aria-hidden':true},'✓')),
    el('small',{},description)));
    select(document.documentElement.dataset.theme);
    return el('div',{class:'theme-settings'},
      el('div',{class:'theme-settings-meta'},el('p',{class:'hint'},'Chọn một giao diện để đổi màu ngay trên thiết bị này.'),status),
      el('div',{class:'theme-picker',role:'group','aria-label':'Chọn giao diện'},options));
  }
  function reset() {
    delete document.documentElement.dataset.theme;
    document.querySelector('meta[name="theme-color"]').content =
      getComputedStyle(document.documentElement).getPropertyValue('--sidebar').trim();
  }

  window.LQ.theme = {init,picker,reset};
})();
