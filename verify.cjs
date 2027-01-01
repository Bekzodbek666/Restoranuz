const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = file => fs.readFileSync(require('node:path').join(__dirname,file),'utf8');
const data = new Map();
const storage = { getItem:key => data.get(key), setItem:(key,value) => data.set(key,value) };
const context = vm.createContext({window:{},structuredClone});
for (const file of ['catalog.js','service.js']) vm.runInContext(read(file),context);
const clock = () => Date.parse('2030-01-01T00:00:00Z');
const make = () => context.window.createRestoranusService(storage,clock);
const service = make();
const contact = {name:'Демо',phone:'+998 90 000 00 00'};
let loyaltyTime = Date.parse('2030-01-31T18:55:00Z');
const loyalty = context.window.createRestoranusService({getItem:()=>null,setItem(){}},()=>loyaltyTime);
function loyaltyOrder(rid,dish) {
  loyalty.add(rid,dish);
  const [id] = loyalty.checkout({...contact,method:'cash'});
  return id;
}
for (let i = 0; i < 4; i++) {
  const id = loyaltyOrder('safran','plov');
  assert.equal(loyalty.snapshot().orders[0].bonusRate,5);
  assert.equal(loyalty.regularVisits('safran'),i);
  for (let step = 0; step < 3; step++) loyalty.advance(id);
}
assert.equal(loyalty.regularVisits('safran'),4);
loyaltyOrder('safran','plov');
assert.equal(loyalty.snapshot().orders[0].earned,6800);
loyaltyOrder('forno','marg');
assert.equal(loyalty.snapshot().orders[0].bonusRate,5);
loyaltyTime = Date.parse('2030-01-31T19:00:00Z');
assert.equal(loyalty.regularVisits('safran'),0);
loyaltyOrder('safran','plov');
assert.equal(loyalty.snapshot().orders[0].bonusRate,5);
service.toggle('favorites','safran');
service.profile({...contact,birthDate:'1995-03-20',username:'demo_guest'});
service.add('safran','plov');
service.add('safran','lamb');
service.quantity('safran','plov',1);
service.quantity('safran','plov',-1);
service.add('forno','marg');
assert.equal(service.orderTotal(service.snapshot().cart),266000);
assert.throws(() => service.checkout({...contact,method:'card'}));
const [id, other] = service.checkout({...contact,method:'demo'});
assert.equal(service.snapshot().cart.length,0);
assert.equal(service.snapshot().orders.length,2);
assert.equal(service.snapshot().orders.find(o => o.id === other).method,'demo');
for (let i=0;i<4;i++) service.advance(id);
assert.equal(service.snapshot().bonuses,9350);
service.add('nori','roll');
const [cashId] = service.checkout({...contact,method:'cash',redeem:true});
const cash = service.snapshot().orders.find(o => o.id === cashId);
assert.equal(cash.method,'cash');
assert.equal(cash.total,88650);
assert.equal(service.snapshot().bonuses,0);
assert.throws(() => service.book('safran',{...contact,date:'2030-01-01',time:'08:00',guests:'2'}));
const booking = service.book('safran',{...contact,date:'2030-01-01',time:'18:30',guests:'2'});
assert.equal(service.snapshot().bookings[0].status,'Подтверждена');
service.cancelBooking(booking);
service.publish({rid:'safran',body:'Вкусный плов <3'});
const post = service.snapshot().posts[0];
assert.equal(post.status,'Опубликована');
const testPhoto = 'data:image/jpeg;base64,AA==';
service.publish({rid:'evos',body:'Фото из EVOS',photo:testPhoto});
const photoPost = service.snapshot().posts[0];
service.toggle('likes',post.id);
service.markRead();
const restored = make().snapshot();
assert.equal(restored.posts.find(p => p.id === post.id).status,'Опубликована');
assert.equal(restored.posts.find(p => p.id === photoPost.id).photo,testPhoto);
assert.equal(restored.bookings[0].status,'Отменена');
assert.equal(restored.favorites[0],'safran');
assert.equal(restored.likes[0],post.id);
assert.equal(restored.profile.name,'Демо');
assert.equal(restored.profile.birthDate,'1995-03-20');
assert.ok(restored.notices.length >= 9 && restored.notices.every(n => n.read));

const elements = new Map();
const app = {innerHTML:'',addEventListener(){},querySelectorAll:() => []};
const location = {hash:''};
const listeners = {};
Object.assign(context,{
  createRestoranusService: context.window.createRestoranusService,
  localStorage:storage,location,
  document:{
    body:{classList:{toggle(){}}},
    querySelector(selector) {
      if (selector === '#app') return app;
    if (['#qr-video','#top-search','#city-map'].includes(selector)) return null;
    if (!elements.has(selector)) elements.set(selector,{textContent:''});
      return elements.get(selector);
    },
    querySelectorAll:() => []
  }
});
Object.assign(context.window,{addEventListener:(name,handler) => {listeners[name] = handler;},scrollTo(){}});
context.URL = URL;
vm.runInContext(read('mobile.js'),context);
vm.runInContext(read('app.js'),context);
const route = hash => {location.hash = '#' + hash; listeners.hashchange(); return app.innerHTML;};
for (const [hash, label] of [['home','Новости и скидки'],['catalog','Найдено заведений'],['restaurant/safran','Тайное меню'],['book/safran','Количество гостей'],['cart','Корзина'],['favorites','Safran'],['profile','Демо'],['activity','Демо-оплата подтверждена'],['feed','photo-grid'],['photo/' + post.id,'Вкусный плов &lt;3']]) {
  assert.ok(route(hash).includes(label),hash);
}
assert.match(route('feed'),new RegExp('#restaurant/evos/' + photoPost.id));
assert.match(route('restaurant/evos/' + photoPost.id),/Фото из EVOS/);
assert.match(route('restaurant/evos'),/Опубликованные фото/);
assert.match(route('new-post/safran'),/value="safran" selected/);
assert.match(route('new-post/terrace-100'),/value="terrace-100" selected>Terrace 100/);
assert.match(route('new-post/wendys-ecobazar'),/value="wendys-ecobazar" selected>Wendy’s · Экобазар/);
assert.match(route('restaurant/terrace-100'),/Мукими, 100/);
assert.match(app.innerHTML,/href="tel:\+998884704444"/);
assert.match(route('restaurant/wendys-ecobazar'),/Ecobozor Chimgan/);
assert.match(route('venue-photos/wendys-ecobazar'),/href="#restaurant\/wendys-ecobazar"/);
const diningPosts = vm.runInContext('guestPosts',context);
const directory = route('catalog');
assert.equal((directory.match(/class="card place"/g) || []).length,15);
vm.runInContext("service.toggle('favorites','terrace-100')",context);
assert.match(route('profile/favorites'),/href="#restaurant\/terrace-100"/);
assert.match(route('favorites'),/Terrace 100/);
vm.runInContext("service.toggle('favorites','terrace-100')",context);
for (const [term,venue] of [['Плов','Safran'],['Пицца','Forno 21'],['Роллы','Nori Room'],['Хумус','Sumac']]) {
  vm.runInContext("filters.budget = '130000'; searchCatalog(" + JSON.stringify(term) + ")",context);
  assert.ok(route('catalog').includes(venue),term);
}
vm.runInContext("searchCatalog('')",context);
assert.equal(diningPosts.length,6);
for (const {id,rid,guest,photo,photoId} of diningPosts) {
  assert.ok(directory.includes('href="#restaurant/' + rid + '"'));
  const publicationLink = 'href="#restaurant/' + rid + '/' + id + '"';
  assert.ok(route('feed').includes(publicationLink));
  assert.ok(route('guest/' + guest).includes(publicationLink));
  assert.ok(route('restaurant/' + rid).includes(publicationLink));
  const publication = route('restaurant/' + rid + '/' + id);
  assert.ok(publication.includes('href="#guest/' + guest + '"'));
  assert.ok(publication.includes('https://www.pexels.com/photo/' + photoId + '/'));
  assert.equal(fs.readFileSync(require('node:path').join(__dirname,photo)).readUInt16BE(0),0xffd8);
  assert.ok(read('offline.js').includes(photo));
  assert.ok(read('serve-mobile.cjs').includes(photo));
}
assert.match(route('venue-photos/evos/' + photoPost.id),/Фото из EVOS/);
assert.doesNotMatch(route('venue-photos/safran'),/Фото из EVOS|feed-evos/);
assert.match(route('profile'),/Подписчики/);
assert.match(app.innerHTML,/<h1>Демо<\/h1>[\s\S]*class="account-bio"><strong>@demo_guest<\/strong>/);
assert.match(app.innerHTML,/name="birthDate" autocomplete="bday" value="1995-03-20"/);
assert.doesNotMatch(app.innerHTML,/name="phone" type="tel" required/);
assert.match(app.innerHTML,/photo-grid/);
assert.match(route('profile/import'),/Импортировать профиль/);
const importData = new Map();
const importStorage = {getItem:key => importData.get(key),setItem:(key,value) => importData.set(key,value)};
const importService = context.window.createRestoranusService(importStorage,clock);
const imported = {name:'Гость',birthDate:'1995-03-20',posts:[
  {rid:'terrace-100',body:'Квиз',photo:testPhoto},{rid:'wendys-ecobazar',body:'Встреча',photo:testPhoto}
]};
importService.profile({phone:contact.phone});
importService.importProfile({...imported,username:'demo_guest'});
importService.importProfile(imported);
assert.throws(() => importService.importProfile({...imported,username:'bad username'}));
assert.throws(() => importService.importProfile({...imported,birthDate:'1995-02-30'}));
assert.throws(() => importService.importProfile({...imported,name:'Другое имя',posts:[...imported.posts,{rid:'unknown'}]}));
const importedState = context.window.createRestoranusService(importStorage,clock).snapshot();
assert.equal(importedState.profile.name,'Гость');
assert.equal(importedState.profile.username,'demo_guest');
assert.equal(importedState.profile.birthDate,imported.birthDate);
assert.equal(importedState.profile.phone,contact.phone);
assert.deepEqual([...importedState.posts.map(item => item.rid)],['terrace-100','wendys-ecobazar']);
assert.match(route('profile/favorites'),/href="#restaurant\/safran"/);
assert.match(app.innerHTML,/account-drawer/);
assert.equal((route('home').match(/class="card post photo-detail"/g) || []).length,6);
assert.match(app.innerHTML,/href="#offers\/bonus"/);
assert.match(route('offers'),/Лично для вас/);
assert.match(app.innerHTML,/#offer\/regular-safran/);
assert.match(app.innerHTML,/#offer\/regular-forno/);
assert.equal((app.innerHTML.match(/href="#offer\/regular-/g) || []).length,4);
assert.match(route('offer/regular-safran'),/Скидка на порцию плова/);
assert.equal((route('offers/pair').match(/class="offer-card" href=/g) || []).length,6);
assert.equal((route('offers/discount').match(/class="offer-card" href=/g) || []).length,6);
route('offers/pair');
assert.doesNotMatch(app.innerHTML,/safran-lunch/);
assert.match(route('offer/safran-lunch'),/href="#restaurant\/safran"/);
route('home');
assert.match(app.innerHTML,/class="post-image" href="#restaurant\/evos"/);
assert.match(app.innerHTML,/aria-label="Комментарии"/);
vm.runInContext("service.comment('kitchen-evos','Хочу попробовать'); openComments.add('kitchen-evos')",context);
assert.match(route('home'),/Хочу попробовать/);
assert.equal(make().snapshot().comments[0].postId,'kitchen-evos');
assert.ok(route('feed').includes(testPhoto));
assert.match(app.innerHTML,/guest-safran\.jpg/);
vm.runInContext('followedPhotos = true',context);
assert.match(route('feed'),/feed-evos\.jpg/);
assert.doesNotMatch(app.innerHTML,/guest-safran\.jpg/);
assert.match(read('style.css'),/\.photo-grid\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
vm.runInContext("filters.q = 'рамен'; filters.area = 'Мирзо-Улугбек'",context);
assert.match(route('catalog'),/Nori Room/);
assert.doesNotMatch(app.innerHTML,/Forno 21/);
vm.runInContext("menuTabs.safran = 'Тайное меню'",context);
assert.match(route('restaurant/safran'),/Томлёная баранина/);
assert.doesNotMatch(app.innerHTML,/Ташкентский плов/);
assert.match(route('home'),/−15% на комбо с лавашем/);
assert.doesNotMatch(app.innerHTML,/−20% на сет для двоих/);
assert.match(route('story/feedup'),/−20% на сет для двоих/);
vm.runInContext("service.toggle('subscriptions','evos'); service.toggle('subscriptions','feedup')",context);
assert.match(route('home'),/−20% на сет для двоих/);
assert.doesNotMatch(app.innerHTML,/−15% на комбо с лавашем/);
assert.deepEqual([...make().snapshot().subscriptions],['oqtepa','feedup']);
assert.match(route('maps'),/Ближайшие к центру Ташкента/);
const mapped = service.venues.filter(venue => venue.point);
assert.equal(mapped.length,11);
for (const venue of mapped) {
  const page = route('restaurant/' + venue.id);
  assert.ok(page.includes('href="#maps/' + venue.id + '"'));
  assert.ok(page.includes('destination=' + venue.point.join(',')));
  assert.ok(page.includes('instagram.com/' + venue.instagram + '/'));
  assert.ok(page.includes(venue.phone));
}
assert.equal((route('restaurant/evos').match(/class="reel"/g) || []).length,4);
vm.runInContext("mapQuery = 'чимган'",context);
assert.match(route('maps'),/Экобазар/);
assert.match(app.innerHTML,/Feed Up/);
assert.doesNotMatch(app.innerHTML,/Afsona/);
vm.runInContext("mapQuery = ''",context);
vm.runInContext("userPoint = service.venue('afsona').point",context);
assert.match(route('maps'),/вы здесь/);
assert.match(app.innerHTML,/1\. <a[^>]+>Afsona/);
assert.match(route('scan'),/Включить камеру/);
assert.equal(vm.runInContext("qrRestaurant('restoranuz:safran').id",context),'safran');
assert.equal(vm.runInContext("qrRestaurant('https://demo.test/#restaurant/nori').id",context),'nori');
assert.equal(vm.runInContext("qrRestaurant('javascript:alert(1)#restaurant/nori')",context),undefined);
assert.equal(typeof require('./jsQR.js'),'function');
assert.match(read('leaflet.js'),/Leaflet 1\.9\.4/);
const calls = {markers:[],tiles:[]};
const map = {
  fitBounds(points,options){calls.bounds = {points,options};},
  setView(point,zoom){calls.view = {point,zoom};}
};
context.document.querySelector = selector => selector === '#city-map' ? {} : null;
Object.assign(context.window,{L:{
  map:() => map,
  control:{zoom:() => ({addTo(){}})},
  tileLayer:(url,options) => {calls.tiles.push({url,options}); return {addTo(){return this;},on(){}};},
  divIcon: options => options,
  marker:(point,options) => ({
    getLatLng(){return point;},
    openPopup(){calls.opened = point;},
    bindPopup(popup){calls.markers.push({point,options,popup});return this;},
    bindTooltip(tooltip){calls.markers.push({point,options,tooltip});return this;},
    addTo(){return this;}
  })
}});
vm.runInContext('fitUser = true; mountCityMap()',context);
assert.equal(calls.tiles[0].url,'https://tile.openstreetmap.org/{z}/{x}/{y}.png');
assert.match(calls.tiles[0].options.attribution,/OpenStreetMap/);
assert.equal(calls.markers.length,12);
assert.match(calls.markers[0].popup,/#restaurant\/afsona/);
assert.equal(calls.markers[11].tooltip,'Вы здесь');
assert.equal(calls.bounds.options.maxZoom,16);
context.document.querySelector = selector => selector === '.map-drawer' ? {open:true} : null;
vm.runInContext("focusVenue('terrace-100')",context);
assert.deepEqual(calls.opened,service.venue('terrace-100').point);
assert.equal(calls.view.zoom,17);
for (const asset of ['hero.jpg','room.jpg','guest-safran.jpg','guest-forno.jpg','feed-evos.jpg','feed-oqtepa.jpg','safran-table.jpg','guest-nori.jpg','forno-oven.jpg','sumac-mezze.jpg','guest-oqtepa.jpg','feedup-counter.jpg',...service.catalog.map(r => r.art + '.jpg')]) assert.ok(read(asset).length > 0,asset);
console.log('PASS — existing scenarios, maps, nearest restaurant and QR routing');
