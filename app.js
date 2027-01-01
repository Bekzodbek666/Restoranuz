'use strict';
const service = createRestoranusService(localStorage);
const app = document.querySelector('#app');
const toast = document.querySelector('#toast');
const cash = amount => new Intl.NumberFormat('ru-RU').format(amount) + ' сум';
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const path = () => location.hash.slice(1).split('/') ;
const link = (label, href, cls = '') => '<a class="' + cls + '" href="#' + href + '">' + label + '</a>';
const action = (label, name, value = '', cls = '', attrs = '') => '<button type="button" class="' + cls + '" data-action="' + name + '" data-value="' + value + '" ' + attrs + '>' + label + '</button>';
const header = (title, text = '') => '<div class="head"><h1>' + title + '</h1>' + (text ? '<p class="muted">' + text + '</p>' : '') + '</div>';
const empty = (text, target = '', label = 'Посмотреть рестораны') => '<div class="empty"><p>' + text + '</p>' + (target ? link(label,target,'pill') : '') + '</div>';
const catalog = service.catalog;
const listedVenues = service.venues.filter(venue => venue.address);
const cartCount = state => state.cart.reduce((sum,row) => sum + row.qty,0);
const filters = {q:'',cuisine:'',area:'',budget:'',sort:''};
const menuTabs = {};
const status = text => '<span class="tag">' + text + '</span>';
const options = (values, current) => values.map(([value,label]) => '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(label) + '</option>').join('');
const contact = (profile, phoneRequired = true) => '<label>Имя<input name="name" required maxlength="70" autocomplete="name" value="' + esc(profile.name) + '"></label><label>Телефон<input name="phone" type="tel"' + (phoneRequired ? ' required' : '') + ' pattern="[+0-9 \\(\\)\\-]{9,22}" maxlength="22" autocomplete="tel" placeholder="+998 90 123 45 67" value="' + esc(profile.phone) + '"></label>';
let toastTimer;
function tell(message) {
  toast.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 3300);
}
function card(r, state) {
  if (!r.menu) return '<article class="card"><div class="card-body"><small>' + esc(r.cuisine + ' · ' + r.area) + '</small><h3>' +
    link(esc(r.name),'restaurant/' + r.id) + '</h3><p>' + esc(r.desc) + '</p><small>' + esc(r.address) + '</small></div></article>';
  const favorite = state.favorites.includes(r.id);
  return '<article class="card">' + link('<img src="' + r.art + '.jpg" alt="" loading="lazy">','restaurant/' + r.id) +
    action(favorite ? '♥' : '♡','favorite',r.id,'heart','aria-label="Избранное · ' + r.name + '" aria-pressed="' + favorite + '"') +
    '<div class="card-body"><div class="card-meta"><small>' + r.cuisine + ' · ' + r.area + '</small><span class="rating">★ ' + r.rating + '</span></div><h3>' + link(r.name,'restaurant/' + r.id) +
    '</h3><p>' + r.desc + '</p><small>Средний чек · ' + cash(r.price) + '</small></div></article>';
}
const cards = (items, state) => '<div class="grid">' + items.map(r => card(r,state)).join('') + '</div>';
const channels = [
  ['evos','EVOS','forest','Скидка','−15% на комбо с лавашем','Пример акции на лаваш, картофель и напиток.'],
  ['oqtepa','Oqtepa','brick','Новость','Новое комбо в меню','Лаваш, хрустящий картофель и соус на выбор.'],
  ['feedup','FEEDUP','violet','Скидка','−20% на сет для двоих','Пример предложения на два бургера, картофель и напитки.'],
  ['safran','Safran','forest','Новость','Плов к обеду','Шеф рассказывает о ташкентском плове.','plov'],
  ['forno','Forno 21','brick','Новость','Маргарита из печи','Пицца с моцареллой и базиликом.','pizza'],
  ['nori','Nori Room','violet','Новость','Вечер у стойки','В подборке от шефа — нигири и свежие роллы.','sushi'],
  ['sumac','Sumac','forest','Новость','Мезе для компании','Хумус, тёплая пита и закуски на общий стол.','hummus']
].map(([id,name,color,kind,title,body,art]) => ({id,name,color,kind,title,body,art}));
function followButton(id,state) {
  const following = state.subscriptions.includes(id);
  return action(following ? 'Отписаться' : 'Подписаться','subscribe',id,following ? 'quiet' : 'secondary','aria-pressed="' + following + '"');
}
function avatar(channel) {
  return '<span class="story-avatar ' + channel.color + '" aria-hidden="true">' + channel.name + '</span>';
}
function channelPost(channel,state) {
  return '<article class="panel channel-post"><div class="row"><div class="channel-author">' + avatar(channel) +
    '<div><strong>' + link(channel.name,'story/' + channel.id) + '</strong><br><small>Демо-публикация</small></div></div>' +
    status(channel.kind) + '</div><h3>' + channel.title + '</h3><p>' + channel.body + '</p>' +
    (channel.art ? '<img src="' + channel.art + '.jpg" alt="" loading="lazy">' : '') +
    '<div class="actions">' + followButton(channel.id,state) +
    (service.restaurant(channel.id) ? link('Меню','restaurant/' + channel.id,'pill secondary') : '') + '</div></article>';
}
const offerCategories = {
  pair:{label:'1+1',hint:'Два по цене одного'},
  discount:{label:'До −50%',hint:'Скидки на блюда'},
  bonus:{label:'Бонусы',hint:'Возврат за заказ'},
  combo:{label:'Комбо',hint:'Готовые наборы'},
  gift:{label:'Подарки',hint:'Приятное дополнение'}
};
const offers = [
  {id:'pizza-pair',type:'pair',rid:'forno',badge:'1+1',title:'Две «Маргариты»',detail:'Две одинаковые пиццы по цене одной.',terms:'По будням с 12:00 до 16:00, один набор на заказ.',price:79000,old:158000},
  {id:'safran-lunch',type:'discount',rid:'safran',badge:'−50%',title:'Ачичук к обеду',detail:'Половина стоимости салата при заказе ташкентского плова.',terms:'В обед с 12:00 до 15:00, одна порция на заказ.',price:14500,old:29000},
  {id:'evos-pair',type:'pair',rid:'evos',badge:'1+1',title:'Лаваш для двоих',detail:'Второй классический лаваш в подарок.',terms:'С понедельника по четверг, один набор на заказ.'},
  {id:'oqtepa-pair',type:'pair',rid:'oqtepa',badge:'1+1',title:'Два куриных лаваша',detail:'Два куриных лаваша по цене одного.',terms:'По будням с 14:00 до 17:00.'},
  {id:'feedup-pair',type:'pair',rid:'feedup',badge:'1+1',title:'Два бургера',detail:'Второй классический бургер в подарок.',terms:'По выходным, один набор на заказ.'},
  {id:'nori-pair',type:'pair',rid:'nori',badge:'1+1',title:'Две порции эдамаме',detail:'Одна порция эдамаме в подарок ко второй.',terms:'По будням с 15:00 до 18:00.',price:34000,old:68000},
  {id:'sumac-pair',type:'pair',rid:'sumac',badge:'1+1',title:'Две порции пахлавы',detail:'Вторая порция ореховой пахлавы в подарок.',terms:'При заказе навынос.',price:36000,old:72000},
  {id:'nori-roll',type:'discount',rid:'nori',badge:'−20%',title:'Ролл с лососем',detail:'Скидка на одну порцию ролла с лососем.',terms:'С 15:00 до 18:00, при заказе навынос.',price:78400,old:98000},
  {id:'forno-dessert',type:'discount',rid:'forno',badge:'−25%',title:'Тирамису к кофе',detail:'Скидка на десерт при заказе кофе.',terms:'По будням до 17:00.',price:34500,old:46000},
  {id:'sumac-hummus',type:'discount',rid:'sumac',badge:'−30%',title:'Хумус с питой',detail:'Скидка на одну порцию хумуса с питой.',terms:'На самовывоз с 12:00 до 16:00.',price:29400,old:42000},
  {id:'evos-lunch',type:'discount',rid:'evos',badge:'−15%',title:'Обеденное комбо',detail:'Скидка на лаваш, картофель и напиток в наборе.',terms:'По будням с 12:00 до 15:00.'},
  {id:'feedup-snack',type:'discount',rid:'feedup',badge:'−40%',title:'Картофель к бургеру',detail:'Скидка на одну порцию картофеля при заказе бургера.',terms:'Одна скидка на заказ.'},
  {id:'regular-bonus',type:'bonus',badge:'+5%',title:'Бонусы за завершённый заказ',detail:'5% от оплаченной суммы зачисляются на бонусный баланс.',terms:'1 бонус = 1 сум. Накопленными бонусами можно покрыть до 20% следующего заказа.'},
  {id:'sumac-combo',type:'combo',rid:'sumac',badge:'Комбо',title:'Хумус и кебаб на двоих',detail:'Хумус с питой и две порции кебаба на углях.',terms:'Доступно на самовывоз.',price:189000,old:216000},
  {id:'oqtepa-combo',type:'combo',rid:'oqtepa',badge:'Комбо',title:'Обед с лавашом',detail:'Лаваш, картофель и холодный напиток в одном наборе.',terms:'Цена действует на готовый набор.',price:49000},
  {id:'feedup-combo',type:'combo',rid:'feedup',badge:'Комбо',title:'Два бургера на компанию',detail:'Два бургера, две порции картофеля и напитки.',terms:'Цена действует на готовый набор.',price:89000},
  {id:'forno-gift',type:'gift',rid:'forno',badge:'Подарок',title:'Тирамису к ужину',detail:'Десерт в подарок при заказе двух пицц.',terms:'Один десерт на заказ, по пятницам с 18:00.'},
  {id:'safran-gift',type:'gift',rid:'safran',badge:'Подарок',title:'Чай к столу',detail:'Чайник зелёного чая к двум порциям плова.',terms:'Один чайник на стол, при заказе в зале.'}
];
const personalDiscounts = [
  {id:'regular-safran',type:'bonus',rid:'safran',badge:'−20%',title:'Ташкентский плов',detail:'Скидка на порцию плова для постоянного гостя.',terms:'До конца месяца, пока действует статус в Safran.',price:54400,old:68000},
  {id:'regular-forno',type:'bonus',rid:'forno',badge:'−15%',title:'Пицца «Маргарита»',detail:'Скидка на одну пиццу для постоянного гостя.',terms:'До конца месяца, пока действует статус в Forno 21.',price:67150,old:79000},
  {id:'regular-nori',type:'bonus',rid:'nori',badge:'−25%',title:'Ролл с лососем',detail:'Скидка на одну порцию ролла для постоянного гостя.',terms:'До конца месяца, пока действует статус в Nori Room.',price:73500,old:98000},
  {id:'regular-sumac',type:'bonus',rid:'sumac',badge:'−20%',title:'Хумус с питой',detail:'Скидка на порцию хумуса для постоянного гостя.',terms:'До конца месяца, пока действует статус в Sumac.',price:33600,old:42000}
];
function offerCard(offer, interactive = true) {
  const venue = service.venue(offer.rid);
  const art = venue?.art || 'room';
  const open = interactive ? '<a class="offer-card" href="#offer/' + offer.id + '">' : '<div class="offer-card">';
  return open + '<div class="offer-image"><img src="' + art +
    '.jpg" alt="" loading="lazy"><span>' + offer.badge + '</span></div><div class="offer-copy"><small>' +
    (venue?.name || 'Restoranuz') + '</small><strong>' + offer.title + '</strong>' +
    (offer.price ? '<div><b>' + cash(offer.price) + '</b>' + (offer.old ? ' <del>' + cash(offer.old) + '</del>' : '') + '</div>' : '') + '</div>' + (interactive ? '</a>' : '</div>');
}
function offerFilters(active) {
  return '<nav class="offer-categories" aria-label="Виды предложений">' + Object.entries(offerCategories).map(([id,category]) =>
    '<a class="offer-filter ' + id + '" href="#offers/' + id + '"' + (active === id ? ' aria-current="page"' : '') +
    '><strong>' + category.label + '</strong><span>' + category.hint + '</span></a>').join('') + '</nav>';
}
function offerList(category) {
  const valid = Object.hasOwn(offerCategories,category);
  return header(valid ? offerCategories[category].label : 'Акции и бонусы','Демонстрационная подборка Restoranuz') +
    offerFilters(category) + (valid ? link('Все предложения','offers','pill secondary spaced') : '') +
    (category === 'bonus' ? personalOffers() : '') +
    (valid ? '<div class="offer-grid spaced">' + offers.filter(offer => offer.type === category).map(offer => offerCard(offer)).join('') + '</div>' : offerShelves());
}
function offerShelf(type,title) {
  return '<section class="offer-shelf"><div class="split"><h3>' + title + '</h3>' + link('Все','offers/' + type,'offer-more') + '</div>' +
    '<div class="offer-rail" tabindex="0" aria-label="' + title + '">' +
    offers.filter(offer => offer.type === type).map(offer => offerCard(offer)).join('') + '</div></section>';
}
function personalOffers() {
  return '<section class="offer-shelf"><div class="split"><h3>Лично для вас</h3></div>' +
    '<div class="offer-rail" tabindex="0" aria-label="Личные скидки">' +
    personalDiscounts.map(offer => offerCard(offer)).join('') + '</div></section>';
}
function offerShelves() {
  return offerShelf('pair','1+1') + offerShelf('discount','Скидки до 50%') + personalOffers() +
    offerShelf('combo','Комбо') + offerShelf('gift','Подарки');
}
function offerDetail(id) {
  const offer = offers.find(item => item.id === id) || personalDiscounts.find(item => item.id === id);
  if (!offer) return empty('Предложение не найдено.','offers','К предложениям');
  const venue = service.venue(offer.rid);
  return '<section class="panel stack offer-detail">' + offerCard(offer,false) + '<p>' + offer.detail + '</p><h3>Условия</h3><p>' + offer.terms +
    '</p><p class="muted">' + (venue ? 'Демо-акция. Указанная цена отображается в витрине и не применяется в корзине.' :
    'Бонусы работают в демонстрационных заказах.') + '</p><div class="actions">' +
    link(venue ? 'Страница заведения' : 'Мой профиль',venue ? 'restaurant/' + venue.id : 'profile','pill') +
    link('Другие предложения','offers/' + offer.type,'pill secondary') + '</div></section>';
}
function home(state) {
  const followed = channels.filter(channel => state.subscriptions.includes(channel.id));
  return '<section aria-label="Истории заведений"><div class="stories">' +
    channels.map(channel => link(avatar(channel) + '<span>' + channel.name + '</span>','story/' + channel.id,'story-link')).join('') +
    '</div></section><section class="section home-offers"><div class="split"><h2>Акции и бонусы</h2>' +
    link('Смотреть все','offers','pill secondary') + '</div>' + offerFilters('') +
    '<small>Демо-предложения</small>' + offerShelves() + '</section><section class="section home-photos"><div class="split"><h2>Публикации</h2>' +
    link('Вся лента','feed','pill secondary') + '</div><div class="large-posts">' +
    allFeedPosts(state).slice(0,6).map(post => postCard(post,state)).join('') +
    '</div></section><section class="section"><div class="split"><h2>Новости и скидки</h2>' +
    link('Подписки','subscriptions','pill secondary') + '</div>' +
    (followed.length ? '<div class="channel-feed">' + followed.map(channel => channelPost(channel,state)).join('') + '</div>' :
      empty('Подпишитесь на заведения, чтобы видеть их новости и скидки.','subscriptions','Выбрать заведения')) +
    '</section><section class="section"><div class="split"><h2>Рестораны Ташкента</h2>' + link('Все рестораны','catalog','pill secondary') +
    '</div>' + cards(catalog.slice(0,3),state) + '</section>';
}
function subscriptions(state) {
  return header('Подписки','Выберите, чьи новости и скидки будут на главной.') + '<div class="stack">' +
    channels.map(channel => '<article class="panel row"><div class="channel-author">' + avatar(channel) +
      '<strong>' + link(channel.name,'story/' + channel.id) + '</strong></div>' + followButton(channel.id,state) + '</article>').join('') + '</div>';
}
function story(id,state) {
  const channel = channels.find(item => item.id === id);
  return channel ? header(channel.name) + '<div class="channel-feed">' + channelPost(channel,state) + '</div>' :
    empty('История не найдена.','home','На главную');
}
function results(state) {
  const q = filters.q.trim().toLowerCase();
  const found = listedVenues.filter(r => (!filters.cuisine || r.cuisine === filters.cuisine) && (!filters.area || r.area === filters.area) && (!filters.budget || r.price <= Number(filters.budget)) &&
    [r.name,r.cuisine,r.area,r.address,r.desc,...(r.menu || []).filter(m => m[4] !== 'Тайное меню').map(m => m[1])].join(' ').toLowerCase().includes(q));
  if (filters.sort === 'rating') found.sort((a,b) => (b.rating || '').localeCompare(a.rating || ''));
  if (filters.sort === 'price') found.sort((a,b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  return '<p class="muted">Найдено заведений · ' + found.length + '</p>' + (found.length ? cards(found,state) : empty('По этим параметрам ничего не найдено.'));
}
function browse(state) {
  const choices = key => [...new Set(listedVenues.map(r => r[key]))].map(v => [v,v]);
  const select = (key,label,values) => '<select aria-label="' + label + '" data-filter="' + key + '">' + options([['',label],...values],filters[key]) + '</select>';
  return header('Рестораны Ташкента','Поиск по названию, району, кухне или блюду.') +
    '<div class="filterbar"><input data-filter="q" type="search" aria-label="Поиск" placeholder="Поиск ресторанов и блюд" value="' + esc(filters.q) + '">' +
    select('cuisine','Все кухни',choices('cuisine')) + select('area','Все районы',choices('area')) + select('budget','Любой чек',[['130000','До 130 000 сум'],['160000','До 160 000 сум']]) + select('sort','По подборке',[['rating','По рейтингу'],['price','Сначала дешевле']]) +
    action('Сбросить','reset','','quiet') + '</div><div id="results" aria-live="polite">' + results(state) + '</div>';
}
function restaurant(r, state, selected) {
  const active = menuTabs[r.id] || 'Меню';
  const tags = ['Меню',...new Set(r.menu.map(item => item[4]))];
  const favorite = state.favorites.includes(r.id);
  const photos = allFeedPosts(state).filter(p => p.rid === r.id);
  const activePhoto = photos.find(post => String(post.id) === selected);
  return '<section class="venue-profile"><img class="venue-cover" src="' + r.art + '.jpg" alt=""><div class="venue-info">' +
    '<div class="row"><p class="eyebrow">' + r.cuisine + ' · ' + r.area + '</p><span class="tag gold">★ ' + r.rating + '</span></div><h1>' + r.name + '</h1><p>' + r.desc + '</p>' +
    '<dl class="venue-facts"><div><dt>Адрес</dt><dd>' + r.address + '</dd></div><div><dt>Часы работы</dt><dd>' + r.hours + '</dd></div><div><dt>Средний чек</dt><dd>' + cash(r.price) + '</dd></div></dl><div class="actions">' +
    link('Забронировать столик','book/' + r.id,'pill') + followButton(r.id,state) + action(favorite ? '♥ В избранном' : '♡ В избранное','favorite',r.id,'quiet','aria-pressed="' + favorite + '"') + '</div></div></section>' +
    '<section class="section"><div class="split"><h2>Опубликованные фото</h2>' + link('Все фото · ' + photos.length,'venue-photos/' + r.id,'pill secondary') + '</div>' +
    (activePhoto ? '<div class="spaced">' + postCard(activePhoto,state) + '</div>' : '') +
    photoGrid(photos.slice(0,3),post => 'restaurant/' + r.id + '/' + post.id) + '</section>' +
    '<section class="section"><div class="split"><h2>Меню</h2><a class="pill secondary" href="#cart">Корзина · <span id="menu-cart-count">' + cartCount(state) +
    '</span></a></div><div class="actions">' + tags.map(tab => action(tab,'menu',tab,tab === active ? '' : 'secondary','aria-pressed="' + (tab === active) + '"')).join('') +
    '</div>' + (active === 'Тайное меню' ? '<p class="spaced muted">Особые позиции от шефа для гостей Restoranuz.</p>' : '') +
    '<div class="menu-grid spaced">' + r.menu.filter(d => active === 'Меню' ? d[4] !== 'Тайное меню' : active === d[4]).map(d =>
      '<article class="panel dish"><small>' + d[4] + '</small><h3>' + d[1] + '</h3><p class="muted">' + d[3] + '</p><div class="row"><strong>' + cash(d[2]) + '</strong>' +
      action('Добавить','add',r.id + '/' + d[0],'','aria-label="Добавить ' + d[1] + '"') + '</div></article>').join('') + '</div></section>';
}
function cart(state) {
  if (!state.cart.length) return header('Корзина') + empty('Добавьте блюда из меню ресторана.','catalog');
  const groups = [...new Set(state.cart.map(row => row.rid))];
  return header('Корзина','Демонстрационный заказ · самовывоз') + '<div class="two"><div class="stack">' +
    groups.map(rid => '<section class="panel"><h3>' + link(service.restaurant(rid).name,'restaurant/' + rid) + '</h3>' + state.cart.filter(row => row.rid === rid).map(row =>
      '<div class="row spaced"><div><strong>' + row.name + '</strong><br><small>' + cash(row.price * row.qty) + '</small></div><div class="actions">' +
      action('−','qty',rid + '/' + row.dishId + '/-1','quiet','aria-label="Убрать порцию · ' + row.name + '"') + '<span>' + row.qty + '</span>' +
      action('+','qty',rid + '/' + row.dishId + '/1','quiet','aria-label="Добавить порцию · ' + row.name + '"') + '</div></div>').join('') + '</section>').join('') +
    '</div><section class="panel"><h2>Оформление</h2><form class="stack" data-form="checkout">' + contact(state.profile) +
    '<label>Способ оплаты<select name="method"><option value="cash">Наличными при получении</option><option value="demo">Демонстрационная онлайн-оплата</option></select></label>' +
    '<p class="muted">Демо-заказ. Деньги не списываются, данные карты не запрашиваются.</p>' +
    (state.bonuses ? '<label class="check"><input type="checkbox" name="redeem">Списать до 20% каждого заказа · доступно ' + cash(state.bonuses) + '</label>' : '') +
    (groups.length > 1 ? '<p class="muted">Для каждого ресторана будет создан отдельный заказ.</p>' : '') +
    '<div class="row"><strong>Итого</strong><strong id="payable">' + cash(service.orderTotal(state.cart)) + '</strong></div><div class="error" role="alert"></div><button>Оформить демо-заказ</button></form></section></div>';
}
function booking(r, state) {
  return header('Забронировать столик',r.name + ' · ' + r.address + ' · ' + r.hours) +
    '<section class="panel"><form class="stack" data-form="book">' + contact(state.profile) +
    '<div class="two"><label>Дата<input required name="date" type="date"></label><label>Время<input required name="time" type="time"></label></div>' +
    '<label>Количество гостей<select name="guests">' + options(Array.from({length:8},(_,i) => [String(i+1),String(i+1)]),'2') + '</select></label>' +
    '<p class="muted">Время Ташкента. Бронирование подтверждается в демонстрационной версии.</p><div class="error" role="alert"></div><button>Забронировать</button></form></section>';
}
function activity(state) {
  const orders = state.orders.map(o => '<article class="panel"><div class="row"><h3>Заказ №' + o.id + '</h3>' + status(service.orderStatuses[o.step]) + '</div><p>' +
    link(service.restaurant(o.rid).name,'restaurant/' + o.rid) + ' · ' + cash(o.total) + '</p><p class="muted">' + (o.method === 'demo' ? 'Демо-оплата подтверждена · без списания' : 'Наличными при получении · демо') +
    '</p><small>' + o.items.map(i => i.name + ' × ' + i.qty).join(', ') + '</small><ol class="steps">' + service.orderStatuses.map((s,i) => '<li' + (i === o.step ? ' aria-current="step"' : '') + '>' + (i < o.step ? '✓ ' : '') + s + '</li>').join('') +
    '</ol>' + (o.step < 3 ? action('Следующий статус (демо)','advance',o.id,'secondary') : '<p class="tag">Начислено ' + cash(o.earned) + ' бонусами</p>') + '</article>').join('');
  const bookings = state.bookings.map(b => '<article class="panel"><div class="row"><h3>Бронь №' + b.id + '</h3>' + status(b.status) +
    '</div><p>' + link(service.restaurant(b.rid).name,'restaurant/' + b.rid) + ' · ' + b.date.split('-').reverse().join('.') + ' в ' + b.time + ' · гостей ' + b.guests + '</p>' +
    (b.status === 'Подтверждена' ? action('Отменить бронь','cancel',b.id,'quiet danger') : '') + '</article>').join('');
  const notices = state.notices.map(n => '<article class="panel"><strong>' + n.message + '</strong><br><small>' + new Date(n.at).toLocaleString('ru-RU') +
    (n.read ? '' : ' · Новое') + '</small></article>').join('');
  return header('Заказы и уведомления') + '<div class="two"><div class="stack"><h2>Заказы</h2>' + (orders || empty('У вас пока нет заказов.','catalog')) +
    '<h2 class="spaced">Бронирования</h2>' + (bookings || empty('У вас пока нет бронирований.')) + '</div><section class="stack"><div class="row"><h2>Уведомления</h2>' +
    (state.notices.some(n => !n.read) ? action('Прочитать все','read','','quiet') : '') + '</div>' + (notices || empty('Уведомлений пока нет.')) + '</section></div>';
}
const guestNames = {kamilla:'Камилла',rustam:'Рустам',nargiza:'Наргиза'};
const guestPosts = [
  {rid:'besh-qozon',guest:'kamilla',photoId:'7444736',body:'Обед с друзьями'},
  {rid:'afsona',guest:'rustam',photoId:'8775040',body:'Встретились за ужином'},
  {rid:'caravan',guest:'nargiza',photoId:'1267321',body:'Вечер в компании'},
  {rid:'gruzinskiy-dvorik',guest:'kamilla',photoId:'7444129',body:'Собрались за большим столом'},
  {rid:'jumanji',guest:'rustam',photoId:'16311689',body:'Ужин после прогулки'},
  {rid:'navvat-broadway',guest:'nargiza',photoId:'8921578',body:'Встреча на выходных'}
].map(post => ({...post,id:'guest-' + post.rid,photo:'guest-dining-' + post.photoId + '.jpg',author:guestNames[post.guest]}));
const seed = [
  {id:'kitchen-evos',rid:'evos',photo:'feed-evos.jpg',author:'EVOS',body:'Лаваш, картофель и напиток в обеденном комбо.'},
  {id:'guest-safran',rid:'safran',photo:'guest-safran.jpg',author:'Малика',body:'Обед с подругой в Safran. За пловом лучше приходить к обеду.'},
  ...guestPosts,
  {id:'room-nori',rid:'nori',photo:'room.jpg',author:'Nori Room',body:'Столики в зале уже готовы к вечерним гостям.'},
  {id:'room-oqtepa',rid:'oqtepa',photo:'feed-oqtepa.jpg',author:'Oqtepa',body:'Вечер в зале — фото из подборки заведения.'},
  {id:'guest-forno',rid:'forno',photo:'guest-forno.jpg',author:'Тимур',body:'Маргарита прямо из печи — мой фаворит.'},
  {id:'table-safran',rid:'safran',photo:'safran-table.jpg',author:'Safran',body:'Чай после обеда в нашей чайхане.'},
  {id:'guest-nori',rid:'nori',photo:'guest-nori.jpg',author:'Азиза',body:'Вечер с друзьями в Nori Room.'},
  {id:'oven-forno',rid:'forno',photo:'forno-oven.jpg',author:'Forno 21',body:'Наша печь перед вечерними заказами.'},
  {id:'mezze-sumac',rid:'sumac',photo:'sumac-mezze.jpg',author:'Sumac',body:'Закуски для общего стола.'},
  {id:'guest-oqtepa',rid:'oqtepa',photo:'guest-oqtepa.jpg',author:'Диёра',body:'Зашли на десерт после прогулки.'},
  {id:'counter-feedup',rid:'feedup',photo:'feedup-counter.jpg',author:'FEEDUP',body:'Обеденное комбо на выдаче.'},
  {id:'kitchen-safran',rid:'safran',photo:'plov.jpg',author:'Safran',body:'Ташкентский плов из нашего казана.'},
  {id:'kitchen-sumac',rid:'sumac',photo:'hummus.jpg',author:'Sumac',body:'Тёплая пита и хумус.'},
  {id:'kitchen-forno',rid:'forno',photo:'pizza.jpg',author:'Forno 21',body:'Пицца из печи, моцарелла и свежий базилик.'}
];
const allFeedPosts = state => [...state.posts.filter(p => p.status === 'Опубликована'), ...seed];
const feedVenue = id => service.venue(id);
const postImage = post => esc(post.photo || (feedVenue(post.rid).art + '.jpg'));
const postIcon = (path,filled = false) => '<svg viewBox="0 0 24 24" fill="' + (filled ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"/></svg>';
const commentIcon = postIcon('M20 11.5a8 8 0 0 1-8 8 8 8 0 0 1-3.5-.8L4 20l1.3-4.2A8 8 0 1 1 20 11.5z');
const venueIcon = postIcon('M14 4h6v6m0-6-9 9m7-1v7H5V6h7');
const openComments = new Set();
function postCard(post,state) {
  const r = feedVenue(post.rid);
  const liked = state.likes.includes(post.id);
  const authorName = esc(post.author === 'Гость Restoranus' ? 'Гость Restoranuz' : post.author);
  const author = post.guest ? link(authorName,'guest/' + post.guest) : authorName;
  const credit = post.photoId ? '<p class="muted">Демо-публикация · <a href="https://www.pexels.com/photo/' + post.photoId + '/">Иллюстрация из Pexels</a></p>' : '';
  const venueRoute = 'restaurant/' + r.id;
  const id = String(post.id);
  const comments = state.comments.filter(item => item.postId === id);
  const listing = comments.map(item => '<p class="body-text"><strong>' + esc(item.author) + '</strong> ' + esc(item.body) + '</p>').join('');
  return '<article class="card post photo-detail"><div class="post-byline"><strong>' + author + '</strong>' + link(r.name,venueRoute,'post-venue') + '</div>' +
    link('<img src="' + postImage(post) + '" alt="' + (post.photoId ? 'Иллюстрация: гости за столом' : 'Фото публикации · ' + esc(r.name)) + '" loading="lazy">',venueRoute,'post-image') +
    '<div class="post-footer"><div class="post-actions">' +
    action(postIcon('M12 20.5s-8-4.8-8-10.1A4.4 4.4 0 0 1 12 8a4.4 4.4 0 0 1 8 2.4c0 5.3-8 10.1-8 10.1z',liked),'like',id,'post-icon','aria-label="Нравится" aria-pressed="' + liked + '"') +
    action(commentIcon + (comments.length ? '<span>' + comments.length + '</span>' : ''),'show-comments',id,'post-icon','aria-label="Комментарии" aria-expanded="' + openComments.has(id) + '"') +
    '<a href="#' + venueRoute + '" class="post-icon post-go" aria-label="Перейти на страницу ' + esc(r.name) + '" title="Перейти на страницу">' + venueIcon + '</a></div>' +
    '<p class="body-text post-caption">' + esc(post.body) + '</p>' + credit + '<div class="post-comments stack"' + (openComments.has(id) ? '' : ' hidden') + '>' +
    (listing || '<p class="muted">Комментариев пока нет.</p>') + '<form class="stack" data-form="comment"><input type="hidden" name="postId" value="' + id +
    '"><label>Комментарий<input name="body" required maxlength="280"></label><div class="error" role="alert"></div><button>Отправить</button></form></div></div></article>';
}
function photoGrid(posts,target) {
  return '<div class="photo-grid">' + posts.map(post => {
    const r = feedVenue(post.rid);
    return '<a class="photo-tile" href="#' + target(post) + '" aria-label="' + esc(post.author + ' · ' + r.name) +
      '"><img src="' + postImage(post) + '" alt="" loading="lazy"><span>' + esc(r.name) + (post.photoId ? ' · Демо' : '') + '</span></a>';
  }).join('') + '</div>';
}
let followedPhotos = false;
function feed(state) {
  const posts = allFeedPosts(state).filter(p => !followedPhotos || state.subscriptions.includes(p.rid));
  return '<div class="feed-heading row"><h1>Лента</h1>' + link('Добавить фото','new-post','pill') + '</div>' +
    '<div class="actions feed-filters" aria-label="Фильтры ленты">' +
    action('Все','feed-filter','all',followedPhotos ? 'quiet' : '', 'aria-pressed="' + !followedPhotos + '"') +
    action('Подписки','feed-filter','followed',followedPhotos ? '' : 'quiet','aria-pressed="' + followedPhotos + '"') + '</div>' +
    (posts.length ? photoGrid(posts,post => 'restaurant/' + post.rid + '/' + post.id) :
      empty('В подписках пока нет фотографий.','subscriptions','Управлять подписками'));
}
function socialRestaurant(r,state,selected) {
  const posts = allFeedPosts(state).filter(post => post.rid === r.id);
  const active = posts.find(post => String(post.id) === selected);
  const cover = r.art ? '<img class="venue-cover" src="' + r.art + '.jpg" alt="">' : '';
  const details = r.address ? '<p>' + esc(r.address) + '</p><p>' + esc(r.desc) + '</p>' +
    (r.phone ? '<p><a href="tel:' + esc(r.phone.replace(/ /g,'')) + '">' + esc(r.phone) + '</a></p>' : '') +
    (r.hours ? '<p>' + esc(r.hours) + '</p>' : '') + '<div class="actions">' +
    r.links.map(([label,url]) => '<a class="pill secondary" href="' + esc(url) + '">' + esc(label) + '</a>').join('') + '</div>' :
    '<p>Фотографии заведения и его гостей</p>';
  return '<section class="' + (cover ? 'venue-profile' : 'panel') + '">' + cover + '<div class="venue-info"><h1>' + esc(r.name) +
    '</h1>' + details + '<div class="actions">' + (cover ? followButton(r.id,state) : '') + link('Добавить фото','new-post/' + r.id,'pill') +
    '</div></div></section><section class="section"><h2>Опубликованные фото</h2>' +
    (active ? '<div class="spaced">' + postCard(active,state) + '</div>' : '') +
    (posts.length ? photoGrid(posts,post => 'restaurant/' + r.id + '/' + post.id) : empty('Пока фотографий нет.')) + '</section>';
}
function venuePhotos(id,selected,state) {
  const venue = feedVenue(id);
  if (!venue) return empty('Заведение не найдено.','feed','К ленте');
  const posts = allFeedPosts(state).filter(post => post.rid === id);
  const active = posts.find(post => String(post.id) === selected);
  return header(venue.name,'Опубликованные фотографии') + '<div class="actions">' +
    link('К ленте','feed','pill secondary') + link('Страница заведения','restaurant/' + id,'pill secondary') +
    link('Добавить фото','new-post/' + id,'pill') + '</div>' + (active ? '<div class="spaced">' + postCard(active,state) + '</div>' : '') +
    '<section class="section"><h2>Все фото · ' + posts.length + '</h2>' +
    (posts.length ? photoGrid(posts,post => 'venue-photos/' + id + '/' + post.id) : empty('Здесь появятся фотографии заведения и его гостей.')) + '</section>';
}
function photoDetail(id,state) {
  const post = allFeedPosts(state).find(item => String(item.id) === id);
  return link('К фотографиям','feed','pill secondary') + (post ? '<div class="spaced">' + postCard(post,state) + '</div>' : empty('Публикация не найдена.'));
}
function guestProfile(id) {
  if (!Object.hasOwn(guestNames,id)) return empty('Профиль не найден.','feed','К ленте');
  const posts = guestPosts.filter(post => post.guest === id);
  return header(guestNames[id],'Демонстрационный профиль гостя') + link('К ленте','feed','pill secondary') +
    '<section class="section"><h2>Публикации · ' + posts.length + '</h2>' + photoGrid(posts,post => 'restaurant/' + post.rid + '/' + post.id) + '</section>';
}
function newPost(state,venueId) {
  const pending = state.posts.filter(p => p.status === 'На модерации');
  return header('Добавить фото') + '<div class="stack"><section class="panel"><form class="stack" data-form="post"><label>Отметить ресторан<select required name="rid">' +
    options([['','Выберите ресторан'],...service.venues.map(r => [r.id,r.name])],feedVenue(venueId) ? venueId : '') + '</select></label><label>Фотография<input required name="photo" type="file" accept="image/*"></label><label>Ваше впечатление<textarea name="body" rows="4" maxlength="600" required></textarea></label><p class="muted">В демоверсии ресторан подтверждает отметку автоматически.</p><div class="error" role="alert"></div><button>Опубликовать</button></form></section>' +
    (pending.length ? '<section class="panel stack"><h2>На модерации</h2>' + pending.map(p => '<div><p>' + status(p.status) + ' ' + link(feedVenue(p.rid).name,'restaurant/' + p.rid) +
    '</p><p class="body-text">' + esc(p.body) + '</p>' + action('Одобрить (демо)','approve',p.id,'secondary') + '</div>').join('') + '</section>' : '') + '</div>';
}
function preparePostPhoto(file) {
  if (!file?.size || file.size > 15 * 1024 * 1024) throw Error('Выберите фотографию размером до 15 МБ.');
  return new Promise((resolve,reject) => {
    const image = new Image();
    const url = URL.createObjectURL(file);
    image.onerror = () => { URL.revokeObjectURL(url); reject(Error('Не удалось открыть фото. Попробуйте JPEG или PNG.')); };
    image.onload = () => {
      URL.revokeObjectURL(url);
      try {
        const ratio = Math.min(1,900 / Math.max(image.naturalWidth,image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1,Math.round(image.naturalWidth * ratio));
        canvas.height = Math.max(1,Math.round(image.naturalHeight * ratio));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(image,0,0,canvas.width,canvas.height);
        resolve(canvas.toDataURL('image/jpeg',0.72));
      } catch { reject(Error('Не удалось обработать фото.')); }
    };
    image.src = url;
  });
}
function profileImportForm() {
  return header('Импорт профиля') + '<section class="panel"><form class="stack" data-form="profile-import">' +
    '<p>Имя, дата рождения и фотографии из файла сохранятся в этом браузере.</p>' +
    '<label>Файл профиля<input type="file" name="profileFile" accept=".json,application/json" required></label>' +
    '<div class="error" role="alert"></div><button>Импортировать профиль</button></form></section>';
}
async function readProfileImport(file) {
  if (!file?.size || file.size > 15 * 1024 * 1024) throw Error('Выберите файл профиля размером до 15 МБ.');
  let entry;
  try { entry = JSON.parse(await file.text()); }
  catch { throw Error('Не удалось прочитать файл профиля.'); }
  if (entry?.format !== 'restoranuz-profile-v1' || !Array.isArray(entry.posts) || entry.posts.length > 10) throw Error('Неверный формат файла профиля.');
  const posts = [];
  for (const post of entry.posts) {
    const {rid,body,jpeg} = post || {};
    if (typeof jpeg !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(jpeg)) throw Error('В файле есть повреждённая фотография.');
    const bytes = Uint8Array.from(atob(jpeg),character => character.charCodeAt(0));
    const photo = await preparePostPhoto(new Blob([bytes],{type:'image/jpeg'}));
    posts.push({rid,body,photo});
  }
  return {name:entry.name,birthDate:entry.birthDate,posts};
}
function profile(state,tab) {
  if (tab === 'import') return profileImportForm();
  const person = state.profile;
  const posts = state.posts.filter(post => post.status === 'Опубликована');
  const saved = catalog.filter(r => state.favorites.includes(r.id));
  const favorites = tab === 'favorites';
  const unread = state.notices.filter(notice => !notice.read).length;
  const name = person.name || 'Гость Restoranuz';
  const avatar = person.avatar ? '<img src="' + esc(person.avatar) + '" alt="">' : esc(name.trim().slice(0,1).toUpperCase());
  const bio = (person.username ? '<strong>@' + esc(person.username) + '</strong>' : '') +
    (person.bio ? '<p class="body-text">' + esc(person.bio) + '</p>' : '');
  const stat = (number,label) => '<span class="profile-stat"><strong>' + number + '</strong><span>' + label + '</span></span>';
  return '<section class="account"><div class="row account-top"><h1>' + esc(name) +
    '</h1>' + action(postIcon('M4 6h16M4 12h16M4 18h16'),'profile-panel','','post-icon','aria-label="Открыть меню профиля"') + '</div>' +
    '<div class="account-overview"><div class="account-avatar">' + avatar + '</div><div class="profile-stats">' +
    link(stat(posts.length,'Публикации'),'profile') + link(stat(state.subscriptions.length,'Подписки'),'subscriptions') +
    stat(0,'Подписчики') + '</div></div>' + (bio ? '<div class="account-bio">' + bio + '</div>' : '') + '<div class="account-actions">' +
    action('Редактировать профиль','profile-panel','edit','quiet') + link('Добавить фото','new-post','pill secondary') + '</div>' +
    '<nav class="account-tabs" aria-label="Разделы профиля"><a href="#profile"' + (!favorites ? ' aria-current="page"' : '') + '>Публикации</a>' +
    '<a href="#profile/favorites"' + (favorites ? ' aria-current="page"' : '') + '>Избранное</a></nav><div id="profile-gallery">' +
    (favorites ? (saved.length ? '<div class="photo-grid">' + saved.map(r => link('<img src="' + r.art + '.jpg" alt=""><span>' + r.name + '</span>','restaurant/' + r.id,'photo-tile')).join('') + '</div>' :
      empty('Сохраните понравившиеся рестораны.','catalog')) : (posts.length ?
      photoGrid(posts,post => 'restaurant/' + post.rid + '/' + post.id) :
      empty('Здесь будут ваши опубликованные фотографии.','new-post','Добавить фото'))) + '</div></section>' +
    '<dialog id="profile-panel" class="account-drawer" aria-labelledby="account-menu-title"><div class="row"><h2 id="account-menu-title">Личный кабинет</h2>' +
    '<form method="dialog"><button class="post-icon" aria-label="Закрыть">×</button></form></div><div class="account-menu">' +
    link('Корзина · ' + cartCount(state),'cart') + link('Заказы и брони','activity') +
    link('Уведомления' + (unread ? ' · ' + unread : ''),'activity') + link('Подписки на заведения','subscriptions') + link('Избранное','profile/favorites') + link('Импорт профиля','profile/import') +
    '<details><summary>Бонусы <strong>' + cash(state.bonuses) + '</strong></summary><p>Обычное начисление — 5%. Для постоянных гостей — 10% в заведении, где получен статус. Бонусами можно покрыть до 20% заказа.</p>' + link('Мои личные бонусы','offers/bonus','pill secondary') + '</details>' +
    '<details id="edit-account"><summary>Редактировать профиль</summary><form class="stack" data-form="profile">' + contact(person, false) +
    '<label>Дата рождения<input type="date" name="birthDate" autocomplete="bday" value="' + esc(person.birthDate) + '"></label>' +
    '<label>Аватар<input type="file" name="avatar" accept="image/*"></label><label>Никнейм<input name="username" maxlength="24" placeholder="username" value="' + esc(person.username) + '"></label>' +
    '<label>О себе<textarea name="bio" rows="3" maxlength="160">' + esc(person.bio) + '</textarea></label><div class="error" role="alert"></div><button>Сохранить профиль</button></form></details></div></dialog>';
}
function render(focus) {
  const [page,id,selected] = path();
  const state = service.snapshot();
  const r = service.restaurant(id);
  const views = {home:() => home(state), catalog:() => browse(state), restaurant:() => r ? restaurant(r,state,selected) :
    feedVenue(id) ? socialRestaurant(feedVenue(id),state,selected) : empty('Ресторан не найден.','catalog'),
    cart:() => cart(state), book:() => r ? booking(r,state) : empty('Ресторан не найден.','catalog'), activity:() => activity(state), feed:() => feed(state),
    favorites:() => header('Избранное') + (state.favorites.length ? cards(catalog.filter(item => state.favorites.includes(item.id)),state) : empty('Сохраните понравившиеся рестораны.','catalog')),
    profile:() => profile(state,id), guest:() => guestProfile(id), maps:() => mobileMaps(), scan:() => mobileScanner(),
    subscriptions:() => subscriptions(state), story:() => story(id,state), photo:() => photoDetail(id,state),
    offers:() => offerList(id), offer:() => offerDetail(id),
    'venue-photos':() => venuePhotos(id,selected,state), 'new-post':() => newPost(state,id)};
  unmountCityMap();
  document.body.classList.toggle('home-page',!page || page === 'home');
  document.body.classList.toggle('map-page',page === 'maps');
  document.body.classList.toggle('scan-page',page === 'scan');
  document.body.classList.toggle('no-top-search',['scan','cart','profile','guest','feed','photo','venue-photos','new-post'].includes(page));
  app.innerHTML = Object.hasOwn(views,page) ? views[page]() : home(state);
  if (page === 'maps') mountCityMap();
  const section = {restaurant:'catalog',book:'catalog',favorites:'profile',story:'home',subscriptions:'home',offers:'home',offer:'home',photo:'feed',guest:'feed','venue-photos':'feed','new-post':'feed'}[page] || page || 'home';
  document.querySelectorAll('header nav a, .mobile-nav a').forEach(a => {
    if (a.hash === '#' + section) a.setAttribute('aria-current','page');
    else a.removeAttribute('aria-current');
  });
  if (focus) [...app.querySelectorAll('button')].find(b => b.dataset.action === focus.action && b.dataset.value === focus.value)?.focus({preventScroll:true});
}
app.addEventListener('input', event => {
  const input = event.target;
  if (input.dataset.filter) {
    filters[input.dataset.filter] = input.value;
    document.querySelector('#results').innerHTML = results(service.snapshot());
  }
  if (input.name === 'redeem') updatePayable(input);
});
app.addEventListener('change', event => {
  if (event.target.id === 'qr-photo') scanPhoto(event.target.files[0]);
});
let profileTouch;
app.addEventListener('touchstart', event => {
  profileTouch = event.touches.length === 1 && event.target.closest('#profile-gallery') ? event.touches[0] : null;
},{passive:true});
app.addEventListener('touchend', event => {
  if (!profileTouch) return;
  const touch = event.changedTouches[0];
  const dx = touch.clientX - profileTouch.clientX;
  const dy = touch.clientY - profileTouch.clientY;
  profileTouch = null;
  if (path()[0] === 'profile' && Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    location.hash = path()[1] === 'favorites' ? 'profile' : 'profile/favorites';
  }
},{passive:true});
function updatePayable(input) {
    const {cart,bonuses} = service.snapshot();
    const cap = [...new Set(cart.map(row => row.rid))].reduce((sum,rid) => sum + Math.floor(service.orderTotal(cart.filter(row => row.rid === rid)) * 0.2),0);
    document.querySelector('#payable').textContent = cash(service.orderTotal(cart) - (input.checked ? Math.min(cap,bonuses) : 0));
}
app.addEventListener('click', event => {
  const drawerLink = event.target.closest('.account-drawer a[href]');
  if (drawerLink) drawerLink.closest('dialog').close();
  const directAction = { 'locate-me':locateMe, 'start-camera':startCamera, 'stop-camera':stopCamera,
    'qr-demo':() => handleQr('restoranuz:safran') };
  const id = event.target.closest('button')?.id;
  if (Object.hasOwn(directAction,id)) { directAction[id](); return; }
  const button = event.target.closest('button[data-action]');
  if (!button) return;
  const {action:name,value} = button.dataset;
  const [rid,dish,change] = value.split('/');
  const draft = name === 'qty' ? Object.fromEntries(new FormData(app.querySelector('[data-form="checkout"]'))) : null;
  try {
    switch (name) {
      case 'favorite': service.toggle('favorites',value); break;
      case 'subscribe': service.toggle('subscriptions',value); break;
      case 'feed-filter': followedPhotos = value === 'followed'; break;
      case 'like': service.toggle('likes',value); break;
      case 'profile-panel': {
        const panel = document.querySelector('#profile-panel');
        const edit = value === 'edit';
        panel.querySelector('#edit-account').open = edit;
        panel.showModal();
        if (edit) panel.querySelector('[name="name"]').focus();
        return;
      }
      case 'show-comments':
        if (openComments.has(value)) openComments.delete(value);
        else openComments.add(value);
        break;
      case 'add':
        service.add(rid,dish);
        document.querySelector('#menu-cart-count').textContent = cartCount(service.snapshot());
        tell('Блюдо добавлено в корзину');
        return;
      case 'qty': service.quantity(rid,dish,Number(change)); break;
      case 'menu': menuTabs[path()[1]] = value; break;
      case 'reset': Object.keys(filters).forEach(k => { filters[k] = ''; }); break;
      case 'advance': service.advance(Number(value)); break;
      case 'cancel': service.cancelBooking(Number(value)); tell('Бронирование отменено'); break;
      case 'approve': service.approve(Number(value)); tell('Публикация появилась в ленте'); break;
      case 'read': service.markRead(); break;
    }
    render(button.dataset);
    const checkout = draft && app.querySelector('[data-form="checkout"]');
    if (checkout) {
      for (const field of ['name','phone','method']) checkout.elements.namedItem(field).value = draft[field];
      const redeem = checkout.elements.namedItem('redeem');
      if (redeem) {
        redeem.checked = Boolean(draft.redeem);
        updatePayable(redeem);
      }
    }
  } catch (error) { tell(error.message); }
});
app.addEventListener('submit', async event => {
  const form = event.target;
  if (form.method === 'dialog') return;
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  try {
    switch (form.dataset.form) {
      case 'search': filters.q = fields.q; location.hash = 'catalog'; return;
      case 'checkout': {
        const ids = service.checkout(fields);
        tell('Принято заказов · ' + ids.length);
        location.hash = 'activity';
        return;
      }
      case 'book': service.book(path()[1],fields); location.hash = 'activity'; tell('Столик забронирован в демо'); return;
      case 'comment':
        if (!allFeedPosts(service.snapshot()).some(post => String(post.id) === fields.postId)) throw Error('Публикация не найдена.');
        service.comment(fields.postId,fields.body);
        break;
      case 'post': {
        const submit = form.querySelector('button[type="submit"],button:not([type])');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          service.publish({...fields,photo:await preparePostPhoto(fields.photo)});
          tell('Фото опубликовано');
          if (path()[0] !== 'new-post') return;
          location.hash = 'venue-photos/' + fields.rid;
          return;
        } finally { submit.disabled = false; }
      }
      case 'profile': {
        const name = fields.name.trim();
        const phone = fields.phone.trim();
        if (!name) throw Error('Укажите имя.');
        if (phone && phone.replace(/\D/g,'').length < 9) throw Error('Проверьте номер телефона.');
        const username = fields.username.trim().replace(/^@/,'').toLowerCase();
        if (username && !/^[a-z0-9_.]{2,24}$/.test(username)) throw Error('Для ника используйте 2–24 латинские буквы, цифры, точки или подчёркивания.');
        const avatar = fields.avatar?.size ? await preparePostPhoto(fields.avatar) : service.snapshot().profile.avatar;
        service.profile({name,phone,birthDate:fields.birthDate,username,bio:fields.bio.trim(),avatar});
        tell('Профиль сохранён');
        if (path()[0] !== 'profile') return;
        break;
      }
      case 'profile-import': {
        const submit = form.querySelector('button');
        if (submit.disabled) return;
        submit.disabled = true;
        try {
          service.importProfile(await readProfileImport(fields.profileFile));
          tell('Профиль и фото сохранены');
          if (path().join('/') === 'profile/import') location.hash = 'profile';
          return;
        } finally { submit.disabled = false; }
      }
    }
    render();
  } catch (error) {
    const inline = form.querySelector('.error');
    if (inline) inline.textContent = error.message;
    else tell(error.message);
  }
});
document.querySelector('#top-search')?.addEventListener('submit', event => {
  event.preventDefault();
  Object.keys(filters).forEach(key => { filters[key] = ''; });
  filters.q = new FormData(event.currentTarget).get('q');
  if (path()[0] === 'catalog') { render(); window.scrollTo(0,0); }
  else location.hash = 'catalog';
});
window.addEventListener('pagehide', stopCamera);
window.addEventListener('hashchange', () => { if (path()[0] !== 'scan') stopCamera(); render(); window.scrollTo(0,0); });
render();
