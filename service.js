'use strict';
// The UI uses this gateway. Replace its local commands with API calls when connecting other modules.
window.createRestoranusService = function (storage, now = Date.now) {
  const key = 'restoranus.client.v1';
  const catalog = window.RestoranusCatalog;
  const venues = [...catalog,...window.RestoranuzSocialVenues];
  const orderStatuses = ['Принят', 'Готовится', 'Готов к выдаче', 'Завершён'];
  const initial = {sequence:1000, cart:[], favorites:[], subscriptions:['evos','oqtepa'], orders:[], bookings:[], posts:[], comments:[], notices:[], likes:[], bonuses:0, profile:{name:'',phone:''}};
  let data;
  try { data = {...initial, ...JSON.parse(storage.getItem(key) || '{}')}; }
  catch { data = structuredClone(initial); }
  function save() { storage.setItem(key, JSON.stringify(data)); }
  function notify(message) { data.notices.unshift({message, at:now(), read:false}); }
  function restaurant(id) { return catalog.find(item => item.id === id); }
  function venue(id) { return venues.find(item => item.id === id); }
  function orderTotal(cart) { return cart.reduce((sum, row) => sum + row.price * row.qty, 0); }
  const orderMonth = new Intl.DateTimeFormat('en',{timeZone:'Asia/Tashkent',year:'numeric',month:'2-digit'});
  function regularVisits(rid, at = now()) {
    const month = orderMonth.format(at);
    return data.orders.filter(order => order.rid === rid && order.step === 3 && Number.isFinite(order.changed) &&
      orderMonth.format(order.changed) === month).length;
  }
  function transition(order) {
    if (order.step >= 3) return false;
    order.step++;
    order.changed = now();
    if (order.step === 3) data.bonuses += order.earned;
    notify('Заказ №' + order.id + ' · ' + orderStatuses[order.step]);
    return true;
  }
  return {
    catalog, restaurant, venues, venue, orderStatuses, orderTotal, regularVisits,
    snapshot: () => structuredClone(data),
    add(rid, dishId) {
      const dish = restaurant(rid)?.menu.find(item => item[0] === dishId);
      if (!dish) return;
      const row = data.cart.find(item => item.dishId === dishId && item.rid === rid);
      if (row) row.qty++;
      else data.cart.push({rid,dishId,name:dish[1],price:dish[2],qty:1});
      save();
    },
    quantity(rid, dishId, change) {
      const row = data.cart.find(item => item.rid === rid && item.dishId === dishId);
      if (!row) return;
      row.qty += change;
      data.cart = data.cart.filter(item => item.qty > 0);
      save();
    },
    toggle(list, id) {
      data[list] = data[list].includes(id) ? data[list].filter(value => value !== id) : [...data[list],id];
      save();
    },
    checkout({name, phone, method, redeem}) {
      if (!data.cart.length || !name.trim() || phone.replace(/\D/g,'').length < 9 || !['cash','demo'].includes(method)) throw Error('Проверьте имя, телефон и содержимое корзины.');
      const ids = [];
      for (const rid of new Set(data.cart.map(row => row.rid))) {
        const items = data.cart.filter(row => row.rid === rid);
        const subtotal = orderTotal(items);
        const discount = redeem ? Math.min(data.bonuses, Math.floor(subtotal * 0.2)) : 0;
        data.bonuses -= discount;
        const total = subtotal - discount;
        const id = ++data.sequence;
        const bonusRate = regularVisits(rid) >= 4 ? 10 : 5;
        data.orders.unshift({id,rid,items,method,subtotal,discount,total,bonusRate,earned:Math.floor(total * bonusRate / 100),step:0,changed:now(),contact:{name,phone}});
        notify('Заказ №' + id + ' принят · ' + restaurant(rid).name);
        ids.push(id);
      }
      data.cart = [];
      save();
      return ids;
    },
    book(rid, fields) {
      const r = restaurant(rid);
      const start = new Date(fields.date + 'T' + fields.time + ':00+05:00').getTime();
      const [open, close] = (r?.hours || '').split('–');
      if (!r || !Number.isFinite(start) || start <= now() || fields.time < open || fields.time >= close || !fields.name.trim() || fields.phone.replace(/\D/g,'').length < 9 || !/^[1-8]$/.test(fields.guests)) throw Error('Укажите будущую дату, время работы ресторана, имя и телефон.');
      const id = ++data.sequence;
      data.bookings.unshift({...fields,id,rid,status:'Подтверждена'});
      notify('Бронь №' + id + ' подтверждена · ' + r.name);
      save();
      return id;
    },
    cancelBooking(id) {
      const entry = data.bookings.find(item => item.id === id && item.status === 'Подтверждена');
      if (!entry) return;
      entry.status = 'Отменена';
      notify('Бронь №' + id + ' отменена');
      save();
    },
    publish({rid,body,photo}) {
      if (!venue(rid) || !body.trim() || body.length > 600) throw Error('Выберите ресторан и напишите текст до 600 символов.');
      const id = ++data.sequence;
      data.posts.unshift({id,rid,body:body.trim(),photo,author:data.profile.name || 'Гость Restoranuz',status:'Опубликована',at:now()});
      notify('Фото опубликовано · ' + venue(rid).name);
      try { save(); }
      catch {
        data.sequence--;
        data.posts.shift();
        data.notices.shift();
        throw Error('Не хватает места для сохранения фотографии в этом браузере.');
      }
    },
    comment(postId,body) {
      const text = body.trim();
      if (!text || text.length > 280) throw Error('Напишите комментарий до 280 символов.');
      data.comments.push({postId:String(postId),body:text,author:data.profile.name || 'Гость Restoranuz'});
      try { save(); }
      catch (error) { data.comments.pop(); throw error; }
    },
    approve(id) {
      const post = data.posts.find(item => item.id === id && item.status === 'На модерации');
      if (!post) return;
      post.status = 'Опубликована';
      notify('Публикация одобрена и появилась в ленте');
      save();
    },
    profile(fields) {
      const previous = data.profile;
      data.profile = {...previous,...fields};
      try { save(); }
      catch (error) { data.profile = previous; throw error; }
    },
    importProfile({name,username,birthDate,posts}) {
      const birthTime = new Date(birthDate + 'T00:00:00Z');
      if (typeof name !== 'string' || !name.trim() || name.trim().length > 70 ||
        !/^\d{4}-\d{2}-\d{2}$/.test(birthDate) || !Number.isFinite(birthTime.getTime()) ||
        birthTime.toISOString().slice(0,10) !== birthDate || birthTime.getTime() > now()) {
        throw Error('Проверьте имя и дату рождения в файле.');
      }
      const profile = {...data.profile,name:name.trim(),birthDate};
      if (username !== undefined) {
        if (typeof username !== 'string' || !/^[a-z0-9_.]{2,24}$/.test(username)) throw Error('Проверьте никнейм в файле.');
        profile.username = username;
      }
      let sequence = data.sequence;
      const additions = [];
      for (const {rid,body,photo} of posts) {
        if (!venue(rid) || typeof body !== 'string' || !body.trim() || body.length > 600) throw Error('Проверьте отметки заведений и подписи к фото.');
        const matches = post => post.rid === rid && post.photo === photo;
        if (!data.posts.some(matches) && !additions.some(matches)) additions.push({
          id:++sequence,rid,body:body.trim(),photo,author:profile.name,status:'Опубликована',at:now()
        });
      }
      const next = {...data,profile,sequence,posts:[...additions,...data.posts]};
      try { storage.setItem(key,JSON.stringify(next)); }
      catch { throw Error('Не хватает места для сохранения профиля и фото в этом браузере.'); }
      data = next;
    },
    markRead() { data.notices.forEach(item => {item.read = true;}); save(); },
    advance(id) {
      const order = data.orders.find(item => item.id === id);
      if (order && transition(order)) save();
    }
  };
};
