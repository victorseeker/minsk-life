(() => {
  const { campus, entries, archived = [] } = window.minskMapPlaces;
  const notesByTitle = new Map([...notes, campus.note].map(note => [note.title, note]));
  const places = entries.map(entry => ({ ...entry, note: notesByTitle.get(entry.title) }));
  const byId = new Map([...places, ...archived].map(place => [place.id, place]));
  const byTitle = new Map([...places, ...archived].map(place => [place.title, place]));
  const campusPlace = byId.get(campus.id);
  const storageKey = 'minsk-life-day-plan-v1';
  const dialog = document.querySelector('#guide-dialog');
  const mapPanel = document.querySelector('#map-panel');
  const mapElement = document.querySelector('#places-map');
  const mapSearch = document.querySelector('#map-search');
  const mapList = document.querySelector('#map-list');
  const planList = document.querySelector('#plan-stops');
  const dateInput = document.querySelector('#plan-date');
  const countLabel = document.querySelector('#plan-count');
  const feedback = document.querySelector('#plan-feedback');
  let plan = { date: '', stops: [] };
  let storageAvailable = true;
  let map;
  let markers;
  const markersForPlace = new Map();
  let usePlan = false;
  let routeQueue = Promise.resolve();
  let lastRouteRequest = 0;
  const routeCache = new Map();
  const travelModes = {
    foot: { label: '步行', google: 'walking' },
    car: { label: '驾车', google: 'driving' }
  };

  const markerTypes = {
    restaurant: { label: '餐厅', path: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M20 3c-3 2-4 5-4 9h4m0-9v18"/>' },
    chinese: { label: '中餐厅', path: '<path d="M3 12h18c0 5-3 8-7 8h-4c-4 0-7-3-7-8Zm5 10h8M4 5l15 4M7 2l13 4"/>' },
    coffee: { label: '咖啡与烘焙', path: '<path d="M4 8h12v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm12 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 3v2m4-2v2"/>' },
    amusement: { label: '游乐体验', path: '<circle cx="12" cy="10" r="7"/><path d="M12 3v14M5 10h14M7 5l10 10m0-10L7 15m5-5 5 11H7l5-11"/>' },
    stage: { label: '演出场馆', path: '<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2"/><ellipse cx="17" cy="15" rx="3" ry="2"/>' },
    museum: { label: '博物馆', path: '<path d="m3 9 9-5 9 5H3Zm1 11h16M6 18v-6m6 6v-6m6 6v-6"/>' },
    bar: { label: '酒吧与夜店', path: '<path d="M3 5h18l-9 9L3 5Zm9 9v6m-4 0h8m1-15 2-3"/>' },
    landmark: { label: '城市景点', path: '<path d="M3 8h4l2-3h6l2 3h4v12H3V8Z"/><circle cx="12" cy="13.5" r="3"/>' },
    outdoors: { label: '公园与自然', path: '<path d="m12 3 4 5h-2l4 5h-3l4 5H5l4-5H6l4-5H8l4-5Zm0 15v3"/>' },
    activity: { label: '运动体验', path: '<circle cx="15.5" cy="4.5" r="1.8"/><path d="m3 12 4-3 4.5-.5 3 3.3 4-.7M11.5 8.5 8 14l4.7 2.8 1.5 4.2M8 14l-2.6 4.2L2 19"/>' },
    wellness: { label: '按摩与放松', path: '<path d="M12 20c-4 0-8-3-8-8 4 0 7 2 8 6 1-4 4-6 8-6 0 5-4 8-8 8Zm0-2c-3-3-3-7 0-11 3 4 3 8 0 11Z"/>' },
    shopping: { label: '购物与休闲', path: '<path d="M5 8h14l1 12H4L5 8Zm4 2V7a3 3 0 0 1 6 0v3"/>' },
    transport: { label: '交通', path: '<rect x="5" y="3" width="14" height="15" rx="3"/><path d="M5 11h14m-7-8v8M8 18l-2 3m10-3 2 3m-9-6h.01m6 0h.01"/>' }
  };
  const categoryTypes = {
    '咖啡与烘焙': 'coffee',
    '餐饮夜生活': 'restaurant',
    '中餐厅': 'chinese',
    '景点公园': 'outdoors',
    '游乐体验': 'amusement',
    '演出博物馆': 'museum',
    '运动体验': 'activity',
    '购物与休闲': 'shopping',
    '交通与生活': 'transport'
  };
  const venueTypes = {
    bardot: 'bar',
    gates: 'landmark',
    'national-library': 'landmark',
    'october-street': 'landmark',
    misuli: 'wellness',
    bolshoi: 'stage',
    circus: 'stage'
  };

  function markerType(place) {
    if (place.id.startsWith('nightclub-') || place.id.startsWith('nightlife-')) return 'bar';
    return venueTypes[place.id] ?? categoryTypes[place.note.category] ?? 'outdoors';
  }

  function markerSymbol(type) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      markerTypes[type].path + '</svg>';
  }

  const legend = document.querySelector('#map-legend');
  for (const [type, detail] of Object.entries(markerTypes)) {
    const item = document.createElement('li');
    const icon = document.createElement('span');
    icon.className = 'map-symbol map-type-' + type;
    icon.innerHTML = markerSymbol(type);
    item.append(icon, detail.label);
    legend.append(item);
  }

  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Array.isArray(saved.stops)) {
      plan.date = /^\d{4}-\d{2}-\d{2}$/.test(saved.date) ? saved.date : '';
      const seen = new Set();
      for (const stop of saved.stops) {
        if (!stop || !byId.has(stop.id) || seen.has(stop.id)) continue;
        seen.add(stop.id);
        plan.stops.push({ id: stop.id, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(stop.time) ? stop.time : '' });
      }
    }
  } catch {
    storageAvailable = false;
  }

  function button(label, handler, className) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    if (className) element.className = className;
    if (handler) element.addEventListener('click', handler);
    return element;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(plan));
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
    document.querySelector('#plan-storage').textContent = storageAvailable ?
      '计划保存在当前浏览器。' : '当前浏览器无法保存，关闭页面前请记下计划。';
  }

  function updateButton(element) {
    const place = byTitle.get(element.dataset.planPlace);
    if (!place) return;
    const added = plan.stops.some(stop => stop.id === place.id);
    element.textContent = added ? '✓ 已加入计划' : '＋ 加入计划';
    element.setAttribute('aria-pressed', String(added));
    element.setAttribute('aria-label', (added ? '从计划移除：' : '加入计划：') + place.title);
  }

  window.minskPlanButton = updateButton;

  function updateCount() {
    countLabel.hidden = !plan.stops.length;
    countLabel.textContent = plan.stops.length;
    document.querySelectorAll('[data-plan-place]').forEach(updateButton);
  }

  function updatePlan() {
    save();
    updateCount();
    if (dialog.open) renderPlan();
    if (usePlan) renderMap();
  }

  function togglePlace(place) {
    const index = plan.stops.findIndex(stop => stop.id === place.id);
    if (index < 0) plan.stops.push({ id: place.id, time: '' });
    else plan.stops.splice(index, 1);
    updatePlan();
    feedback.textContent = place.title + (index < 0 ? '已加入一日计划。' : '已从一日计划移除。');
  }

  document.addEventListener('click', event => {
    const action = event.target.closest('button[data-plan-place]');
    const place = action && byTitle.get(action.dataset.planPlace);
    if (place) togglePlace(place);
  });

  function planButton(place) {
    const add = button('', null, 'add-stop');
    add.dataset.planPlace = place.title;
    updateButton(add);
    return add;
  }

  function showPlan() {
    dateInput.value = plan.date;
    renderPlan();
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }

  function itineraryMap() {
    return plan.stops.map(stop => byId.get(stop.id));
  }

  function routeLink(place) {
    const target = place.points[0]?.destination || place.note.destination;
    if (!target) return null;
    return externalLink('导航 ↗', 'https://www.google.com/maps/dir/?api=1&dir_action=navigate&destination=' + encodeURIComponent(target));
  }

  function moveStop(index, offset) {
    const next = index + offset;
    [plan.stops[next], plan.stops[index]] = [plan.stops[index], plan.stops[next]];
    updatePlan();
    const row = planList.children[next];
    const action = row.querySelector(offset < 0 ? '[data-move-up]' : '[data-move-down]');
    (action.disabled ? row.querySelector('.stop-title') : action).focus();
  }

  function renderPlan() {
    document.querySelector('#plan-empty').hidden = plan.stops.length > 0;
    document.querySelector('#plan-map').disabled = !plan.stops.length;
    document.querySelector('#plan-storage').textContent = storageAvailable ?
      '计划保存在当前浏览器。' : '当前浏览器无法保存，关闭页面前请记下计划。';
    planList.replaceChildren(...plan.stops.map((stop, index) => {
      const place = byId.get(stop.id);
      const row = document.createElement('li');
      const title = button(place.title, () => openNote(place.note), 'stop-title');
      const timeLabel = document.createElement('label');
      timeLabel.textContent = '到达时间';
      const time = document.createElement('input');
      time.type = 'time';
      time.value = stop.time;
      time.setAttribute('aria-label', place.title + ' 到达时间');
      time.addEventListener('change', () => {
        stop.time = time.value;
        save();
      });
      timeLabel.append(time);
      const actions = document.createElement('div');
      actions.className = 'stop-actions';
      const up = button('上移', () => moveStop(index, -1));
      const down = button('下移', () => moveStop(index, 1));
      up.dataset.moveUp = '';
      down.dataset.moveDown = '';
      up.disabled = index === 0;
      down.disabled = index === plan.stops.length - 1;
      const remove = button('移除', () => {
        togglePlace(place);
        const next = planList.children[Math.min(index, plan.stops.length - 1)];
        (next?.querySelector('.stop-title') ?? dateInput).focus();
      });
      for (const action of [up, down, remove]) action.setAttribute('aria-label', action.textContent + '：' + place.title);
      actions.append(up, down, remove);
      const navigation = routeLink(place);
      if (navigation) actions.append(navigation);
      row.append(title, timeLabel, actions);
      return row;
    }));
  }

  dateInput.addEventListener('change', () => {
    plan.date = dateInput.value;
    save();
  });

  function initMap() {
    if (map || !window.L) return;
    map = L.map(mapElement, { scrollWheelZoom: false });
    const zoom = map.zoomControl;
    zoom.getContainer().querySelector('.leaflet-control-zoom-in').setAttribute('aria-label', '放大');
    zoom.getContainer().querySelector('.leaflet-control-zoom-out').setAttribute('aria-label', '缩小');
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap">纠正地图</a>'
    }).addTo(map);
    markers = L.layerGroup().addTo(map);
  }

  function showCampus() {
    map?.setView(campusPlace.points[0].coordinates, 14);
  }

  function mapPlaces() {
    return usePlan ? itineraryMap() : places;
  }

  function fitPlaces() {
    if (!map) return;
    const positions = mapPlaces().flatMap(place => place.points.map(point => point.coordinates));
    if (positions.length) map.fitBounds(positions, { padding: [34, 34], maxZoom: 15 });
    else showCampus();
  }

  function campusRoute(mode, destination, isCurrent) {
    const key = mode + ':' + destination.join(',');
    const request = routeQueue.then(async () => {
      if (!isCurrent()) return null;
      if (routeCache.has(key)) return routeCache.get(key);
      const waitTime = Math.max(0, lastRouteRequest + 1100 - Date.now());
      if (waitTime) await new Promise(resolve => setTimeout(resolve, waitTime));
      if (!isCurrent()) return null;
      const coordinates = [campusPlace.points[0].coordinates, destination]
        .map(([lat, lon]) => lon + ',' + lat).join(';');
      const url = 'https://routing.openstreetmap.de/routed-' + mode + '/route/v1/driving/' +
        coordinates + '?overview=false&steps=false&alternatives=false&generate_hints=false';
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8500);
      lastRouteRequest = Date.now();
      try {
        const response = await fetch(url, { signal: controller.signal, credentials: 'omit' });
        if (!response.ok) throw new Error('Route query failed');
        const result = await response.json();
        const route = result.routes?.[0];
        if (result.code !== 'Ok' || !Number.isFinite(route?.distance) || !Number.isFinite(route?.duration) ||
            result.waypoints?.some(waypoint => waypoint.distance > 250)) return null;
        routeCache.set(key, route);
        return route;
      } finally {
        clearTimeout(timer);
      }
    });
    routeQueue = request.catch(() => {});
    return request;
  }

  function routeDistance(meters) {
    if (meters < 1000) return Math.round(meters) + ' 米';
    return (meters / 1000).toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + ' 公里';
  }

  function routeTime(seconds) {
    const minutes = Math.max(1, Math.round(seconds / 60));
    if (minutes < 60) return minutes + ' 分钟';
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;
    return hours + ' 小时' + (remaining ? ' ' + remaining + ' 分钟' : '');
  }

  function routePreview(place, point, isOpen) {
    const panel = document.createElement('section');
    panel.className = 'campus-route';
    const title = document.createElement('strong');
    title.textContent = place.id === campus.id ? 'BNTU 主楼 · 路线起点' : '从 BNTU 主楼出发';
    panel.append(title);
    if (place.id === campus.id) return panel;

    const metrics = document.createElement('p');
    metrics.className = 'route-metrics';
    metrics.setAttribute('role', 'status');
    const straightDistance = routeDistance(L.latLng(campusPlace.points[0].coordinates).distanceTo(point.coordinates));
    if (point.route === false) {
      metrics.textContent = '直线距离 ' + straightDistance + ' · 请选择具体入口再导航';
      panel.append(metrics);
      return panel;
    }

    const modes = document.createElement('div');
    modes.className = 'route-modes';
    modes.setAttribute('role', 'group');
    modes.setAttribute('aria-label', '出行方式');
    const links = document.createElement('div');
    links.className = 'route-links';
    const directions = externalLink('从 BNTU 导航 ↗', 'https://www.google.com/maps/dir/');
    links.append(directions, externalLink('路线数据：FOSSGIS', 'https://routing.openstreetmap.de/about.html'));
    let selected = 0;
    for (const [mode, travel] of Object.entries(travelModes)) {
      const choice = button(travel.label, () => selectMode(mode));
      choice.dataset.mode = mode;
      modes.append(choice);
    }
    panel.append(modes, metrics, links);

    async function selectMode(mode) {
      const requestId = ++selected;
      const isCurrent = () => requestId === selected && panel.isConnected && isOpen();
      for (const choice of modes.children) {
        choice.setAttribute('aria-pressed', String(choice.dataset.mode === mode));
      }
      const parameters = new URLSearchParams({
        api: '1',
        origin: campusPlace.points[0].coordinates.join(','),
        destination: point.coordinates.join(','),
        travelmode: travelModes[mode].google
      });
      directions.href = 'https://www.google.com/maps/dir/?' + parameters;
      metrics.textContent = '正在计算' + travelModes[mode].label + '路线…';
      const route = await campusRoute(mode, point.coordinates, isCurrent).catch(() => null);
      if (!isCurrent()) return;
      metrics.textContent = route ? routeDistance(route.distance) + ' · 约 ' + routeTime(route.duration) :
        '路线暂不可用 · 直线距离 ' + straightDistance;
    }
    selectMode('foot');
    return panel;
  }

  function popupContent(place, point, marker) {
    const popup = document.createElement('div');
    popup.className = 'map-popup';
    const title = document.createElement('strong');
    title.textContent = point.label || place.title;
    popup.append(title);
    const description = point.hint || (point.label ? place.title : place.note.address);
    if (description) {
      const text = document.createElement('p');
      text.textContent = description;
      popup.append(text);
    }
    popup.append(routePreview(place, point, () => marker.isPopupOpen()));
    const actions = document.createElement('div');
    actions.append(button('看详情', () => openNote(place.note)), planButton(place));
    if (point.source) actions.append(externalLink('点位来源 ↗', point.source));
    popup.append(actions);
    return popup;
  }

  function renderMap() {
    const entries = mapPlaces();
    const displayed = entries.includes(campusPlace) ? entries : [...entries, campusPlace];
    markersForPlace.clear();
    markers?.clearLayers();
    for (const [index, place] of displayed.entries()) {
      const points = [];
      for (const point of place.points) {
        if (!map) continue;
        const isCampus = place.id === campus.id;
        const type = markerType(place);
        const order = usePlan ? '<span class="map-pin-order">' + (index + 1) + '</span>' : '';
        const title = point.label || place.title;
        const icon = L.divIcon({
          className: isCampus ? 'map-pin map-pin-campus' : 'map-pin map-type-' + type,
          html: isCampus ? 'BNTU' : markerSymbol(type) + order,
          iconSize: isCampus ? [60, 31] : [27, 27],
          iconAnchor: isCampus ? [30, 35] : [13, 13],
          popupAnchor: [0, isCampus ? -34 : -13]
        });
        const marker = L.marker(point.coordinates, { icon, title, alt: title, zIndexOffset: isCampus ? 1000 : 0 })
          .bindPopup(() => popupContent(place, point, marker)).addTo(markers);
        points.push(marker);
      }
      markersForPlace.set(place.id, points);
    }
    renderMapList();
  }

  function renderMapList() {
    const entries = mapPlaces();
    const term = mapSearch.value.trim().toLocaleLowerCase();
    const matching = entries.filter(place => [place.title, place.note.address, ...place.points.map(point => point.label || '')]
      .some(value => value.toLocaleLowerCase().includes(term)));
    mapList.replaceChildren(...matching.map(place => {
      const li = document.createElement('li');
      if (place.id === campus.id) li.className = 'map-campus-row';
      const name = button(place.title, () => {
        if (!map && window.L && place.points.length) {
          initMap();
          renderMap();
          showCampus();
        }
        const points = markersForPlace.get(place.id) ?? [];
        if (!points.length) openNote(place.note);
        else {
          const bounds = mapElement.getBoundingClientRect();
          if (bounds.top < 0 || bounds.bottom > window.innerHeight) {
            mapElement.scrollIntoView({ block: 'nearest' });
          }
          if (points.length === 1) {
            map.setView(points[0].getLatLng(), 16);
            points[0].openPopup();
          } else map.fitBounds(points.map(marker => marker.getLatLng()), { padding: [30, 30], maxZoom: 16 });
        }
      }, 'map-list-name');
      li.append(name, planButton(place));
      if (!place.points.length) {
        const hint = document.createElement('small');
        hint.textContent = '暂无可确认点位，点击看详情';
        li.append(hint);
      }
      return li;
    }));
    const locatable = matching.filter(place => place.points.length).length;
    document.querySelector('#map-summary').textContent = window.L ?
      `${matching.length} 条 · ${locatable} 条有地图点位` : '底图暂时无法加载，仍可从列表查看地点。';
  }

  function showMap(onlyPlan) {
    usePlan = onlyPlan;
    mapSearch.value = '';
    initMap();
    renderMap();
    if (onlyPlan) fitPlaces();
    else showCampus();
    document.querySelector('#map-all').textContent = onlyPlan ? '切回全部点位' : '查看全部点位';
  }

  function showItineraryMap() {
    dialog.close();
    showMap(true);
    mapPanel.focus({ preventScroll: true });
    mapPanel.scrollIntoView({ block: 'start' });
  }

  document.querySelector('#open-plan').addEventListener('click', showPlan);
  document.querySelector('#map-to-plan').addEventListener('click', showPlan);
  document.querySelector('#plan-map').addEventListener('click', showItineraryMap);
  document.querySelector('#map-campus').addEventListener('click', () => {
    if (!map) showMap(usePlan);
    showCampus();
  });
  document.querySelector('#map-all').addEventListener('click', () => {
    if (usePlan || !map) showMap(false);
    fitPlaces();
  });
  mapSearch.addEventListener('input', renderMapList);
  renderMapList();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (!map) showMap(usePlan);
    });
    observer.observe(mapElement);
  } else showMap(false);
  updateCount();
})();
