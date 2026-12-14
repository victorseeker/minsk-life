(() => {
  const { campus, entries } = mapData;
  const places = entries.map(entry => ({ ...entry, note: notesByTitle.get(entry.title) }));
  const bntu = places.find(place => place.id === campus.id);
  function originPlace(school) {
    if (school === schools[0]&&!school.custom) return bntu;
    const {code,name,address,coordinates,source} = school;
    return {id:code,title:code+' · '+name,points:[{coordinates,source}],note:{category:'校园',address}};
  }
  let campusPlace = originPlace(activeSchool);
  places[0] = campusPlace;
  const mapElement = document.querySelector('#places-map');
  let map;
  let markers, campusMarker;
  const firstMarkerByPlaceId = new Map();
  let routeQueue = Promise.resolve();
  let lastRouteRequest = 0;
  const routeCache = new Map();
  const travelModes = {
    foot: { label: '步行', google: 'walking' },
    car: { label: '驾车', google: 'driving' }
  };

  const markerPaths = {
    groceries: '<path d="m3 10 2 10h14l2-10zM7 10l4-7m6 7-4-7M9 14v3m6-3v3"/>',
    hair: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8 8l13 12M8 16 21 4"/>',
    billiards: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="9" r="2.5"/><ellipse cx="12" cy="14.5" rx="3.2" ry="3"/>',
    dice: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 8h.1M16 8h.1M12 12h.1M8 16h.1M16 16h.1" stroke-width="3"/>',
    printer: '<path d="M6 8V3h12v5M6 17H3V8h18v9h-3M6 13h12v8H6zM16 10.5h1"/>',
    phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
    restaurant: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M20 3c-3 2-4 5-4 9h4m0-9v18"/>',
    chinese: '<path d="M3 12h18c0 5-3 8-7 8h-4c-4 0-7-3-7-8Zm5 10h8M4 5l15 4M7 2l13 4"/>',
    coffee: '<path d="M4 8h12v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8Zm12 1h2a2 2 0 0 1 0 4h-2M3 21h17M8 3v2m4-2v2"/>',
    amusement: '<circle cx="12" cy="10" r="7"/><path d="M12 3v14M5 10h14M7 5l10 10m0-10L7 15m5-5 5 11H7l5-11"/>',
    stage: '<path d="M9 17V5l11-2v12M9 9l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2"/><ellipse cx="17" cy="15" rx="3" ry="2"/>',
    museum: '<path d="m3 9 9-5 9 5H3Zm1 11h16M6 18v-6m6 6v-6m6 6v-6"/>',
    bar: '<path d="M3 5h18l-9 9L3 5Zm9 9v6m-4 0h8m1-15 2-3"/>',
    landmark: '<path d="M3 8h4l2-3h6l2 3h4v12H3V8Z"/><circle cx="12" cy="13.5" r="3"/>',
    outdoors: '<path d="m12 3 4 5h-2l4 5h-3l4 5H5l4-5H6l4-5H8l4-5Zm0 15v3"/>',
    activity: '<circle cx="15.5" cy="4.5" r="1.8"/><path d="m3 12 4-3 4.5-.5 3 3.3 4-.7M11.5 8.5 8 14l4.7 2.8 1.5 4.2M8 14l-2.6 4.2L2 19"/>',
    wellness: '<path d="M12 20c-4 0-8-3-8-8 4 0 7 2 8 6 1-4 4-6 8-6 0 5-4 8-8 8Zm0-2c-3-3-3-7 0-11 3 4 3 8 0 11Z"/>',
    shopping: '<path d="M5 8h14l1 12H4L5 8Zm4 2V7a3 3 0 0 1 6 0v3"/>',
    services: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8h.01"/>',
    clinic: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M12 8v8m-4-4h8"/>',
    pharmacy: '<path d="m8 5 10 10m.5-9.5a5 5 0 0 1 0 7l-6 6a5 5 0 0 1-7-7l6-6a5 5 0 0 1 7 0Z"/>',
    police: '<path d="M12 3c3 2 6 3 8 3v5c0 5-3 8-8 10-5-2-8-5-8-10V6c2 0 5-1 8-3Z"/>',
    post: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/>'
  };
  const categoryTypes = {
    '咖啡与烘焙': 'coffee',
    '餐厅': 'restaurant',
    '酒吧与夜店': 'bar',
    '中餐厅': 'chinese',
    '景点公园': 'outdoors',
    '游乐体验': 'amusement',
    '演出博物馆': 'museum',
    '运动体验': 'activity',
    '购物': 'shopping',
    '亚洲食品': 'groceries',
    '理发': 'hair',
    '聚会娱乐': 'dice',
    '按摩与放松': 'wellness',
    '生活服务': 'services'
  };
  const venueTypes = {
    'more-victory':'landmark','more-island':'landmark',
    gates: 'landmark',
    'student-pyramid':'billiards','student-center':'billiards','student-europa':'billiards',
    'student-tabu':'stage','student-robo':'printer','student-format':'printer','city-printshop':'printer',
    'student-tek':'phone','student-rem':'phone',
    'city-trinity': 'landmark',
    'city-hall': 'landmark',
    'national-library': 'landmark',
    'october-street': 'landmark',
    bolshoi: 'stage',
    circus: 'stage',
    'bntu-october': 'stage',
    'service-student-clinic': 'clinic',
    'service-city-hospital': 'clinic',
    'service-pharmacy-87': 'pharmacy',
    'service-pharmacy-surganova': 'pharmacy',
    'service-police': 'police',
    'service-post-office': 'post'
  };

  function markerType(place) {
    return (window.editedIcons?.has(place.note.category)?categoryTypes[place.note.category]:null) ?? venueTypes[place.id] ?? categoryTypes[place.note.category] ?? 'outdoors';
  }

  function markerSymbol(type) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      markerPaths[type] + '</svg>';
  }

  const legend = document.querySelector('#map-legend');
  window.mapIcons=categoryTypes;
  function buildLegend(){
  legend.replaceChildren();
  for (const category of placeCategories) {
    const type = categoryTypes[category];
    const item = document.createElement('li');
    const toggle = button(category, () => {
      toggleCategory(category);
      showMap();
    });
    toggle.dataset.category = category;
    toggle.setAttribute('aria-pressed', String(category === selectedCategory));
    const icon = document.createElement('span');
    icon.className = 'map-symbol map-type-' + type;
    icon.innerHTML = markerSymbol(type);
    toggle.prepend(icon);
    item.append(toggle);
    legend.append(item);
  }

  }
  buildLegend();
  document.addEventListener('studio-map',()=>{
    buildLegend();routeCache.clear();
    schoolChoice.replaceChildren(...schools.map(s=>new Option(s.code+' · '+s.name,s.code)));
    campusPlace=places[0]=originPlace(activeSchool);
    updateSchoolLabel();updateCounts();
    if(map){map.closePopup();renderMap()}
  });
  function button(label, handler) {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = label;
    element.addEventListener('click', handler);
    return element;
  }

  function initMap() {
    map = L.map(mapElement, { scrollWheelZoom: true });
    const zoom = map.zoomControl;
    zoom.getContainer().querySelector('.leaflet-control-zoom-in').setAttribute('aria-label', '放大');
    zoom.getContainer().querySelector('.leaflet-control-zoom-out').setAttribute('aria-label', '缩小');
    map.attributionControl.setPrefix(false);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · <a href="https://www.openstreetmap.org/fixthemap">纠正地图</a>'
    }).addTo(map);
    markers = L.layerGroup().addTo(map);
    const panel = document.createElement('dialog');
    panel.id = 'full-map';
    panel.setAttribute('aria-label','全屏地图');
    document.body.append(panel);
    const home = mapElement.parentNode;
    const placeholder = document.createElement('div');
    const legendSlot = document.createComment('map legend');
    const expand = button('全屏', () => {
      if(panel.open){ panel.close(); return; }
      placeholder.style.height = mapElement.offsetHeight + 'px';
      home.insertBefore(placeholder,mapElement);
      legend.before(legendSlot);
      panel.append(legend,mapElement);
      expand.textContent='退出全屏';
      panel.showModal();
      map.invalidateSize({animate:false});
      expand.focus({preventScroll:true});
    });
    expand.className='map-expand';
    expand.setAttribute('aria-controls',panel.id);
    L.DomEvent.disableClickPropagation(expand);
    const control=L.control({position:'topright'});
    control.onAdd=()=>expand;
    control.addTo(map);
    panel.addEventListener('close',()=>{
      legendSlot.replaceWith(legend);
      placeholder.replaceWith(mapElement);
      expand.textContent='全屏';
      map.invalidateSize({animate:false});
      expand.focus({preventScroll:true});
    });
    new ResizeObserver(()=>map.invalidateSize({animate:false})).observe(mapElement);
  }

  function showCampus() {
    map?.setView(campusPlace.points[0].coordinates, 14);
  }

  function visiblePlaces() {
    const now=localMinutes(new Date());
    return places.filter(place=>place===campusPlace||((selectedCategory==='全部'||place.note.category===selectedCategory)&&matchesOpen(place.id,now)));
  }

  document.addEventListener('minsk-category-change', () => {
    for (const toggle of legend.querySelectorAll('button')) {
      toggle.setAttribute('aria-pressed', String(toggle.dataset.category === selectedCategory));
    }
    if (!map) return;
    renderMap();
    fitPlaces();
  });

  function fitPlaces() {
    if (!map) return;
    const positions = visiblePlaces().flatMap(place => place.points.map(point => point.coordinates));
    if (positions.length) map.fitBounds(positions, { padding: [34, 34], maxZoom: 15 });
    else showCampus();
  }

  function campusRoute(mode, destination, isCurrent) {
    const key = activeSchool.code + ':' + mode + ':' + destination.join(',');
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

  function routePreview(place, point, isOpen) {
    const panel = document.createElement('section');
    panel.className = 'campus-route';
    const title = document.createElement('strong');
    title.textContent = place === campusPlace ? '路线起点' : '从 ' + activeSchool.code + ' 出发';
    panel.append(title);
    if (place === campusPlace) return panel;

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
    const directions = externalLink('从 ' + activeSchool.code + ' 导航 ↗', 'https://www.google.com/maps/dir/');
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
      metrics.textContent = route ? routeDistance(route.distance) + ' · 约 ' + formatTravelTime(route.duration) :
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
    if (place === campusPlace && place !== bntu) {
      actions.append(externalLink('学校导航 ↗','https://www.google.com/maps/dir/?api=1&destination='+point.coordinates.join(',')));
    } else actions.append(button('看详情', () => openNote(place.note)));
    if (point.source) actions.append(externalLink('点位来源 ↗', point.source));
    popup.append(actions);
    return popup;
  }

  let visiblePins=[];
  function choosePin(current){
    const at=map.latLngToContainerPoint(current.marker.getLatLng());
    const close=visiblePins.filter(v=>v===current||at.distanceTo(map.latLngToContainerPoint(v.marker.getLatLng()))<26);
    if(close.length<2)return;
    const box=document.createElement('div');box.className='pin-picker';
    const title=document.createElement('strong');title.textContent='这里有 '+close.length+' 个地点';box.append(title);
    for(const v of close){
     const option=button(v.title,()=>{map.closePopup();v.marker.openPopup()});
     box.append(option);
    }
    L.popup({maxWidth:270}).setLatLng(current.marker.getLatLng()).setContent(box).openOn(map);
  }
  function renderMap() {
    visiblePins=[];
    campusMarker?.remove();
    markers.clearLayers();
    nearbyResults();
    firstMarkerByPlaceId.clear();
    for (const place of visiblePlaces()) {
      for (const point of place.points) {
        const isCampus = place === campusPlace;
        const type = markerType(place);
        const title = point.label || place.title;
        const icon = L.divIcon({
          className: isCampus ? 'map-pin map-pin-campus' : 'map-pin map-type-' + type,
          html: isCampus ? activeSchool.code : markerSymbol(type),
          iconSize: isCampus ? [70, 31] : [27, 27],
          iconAnchor: isCampus ? [35, 35] : [13, 13],
          popupAnchor: [0, isCampus ? -34 : -13]
        });
        const marker = L.marker(point.coordinates, { icon, title, alt: title, zIndexOffset: isCampus ? 1000 : 0 })
          .bindPopup(() => popupContent(place, point, marker)).addTo(isCampus?map:markers);
        const record={marker,title};visiblePins.push(record);
        marker.on('click',()=>choosePin(record));
        if(isCampus)campusMarker=marker;
        if (!firstMarkerByPlaceId.has(place.id)) firstMarkerByPlaceId.set(place.id, marker);
      }
    }
  }

  document.addEventListener('minsk-show-map-place', event => {
    if (event.detail === bntu.id && campusPlace !== bntu) {
      showMap();
      if(map) {
        map.setView(bntu.points[0].coordinates,16);
        L.popup().setLatLng(bntu.points[0].coordinates).setContent(bntu.title).openOn(map);
        mapElement.scrollIntoView({block:'center'});
      }
      return;
    }
    const place = places.find(entry => entry.id === event.detail);
    if (!place?.points.length) return;
    if(onlyOpen.checked&&!matchesOpen(place.id,localMinutes(new Date()))){onlyOpen.checked=false;onlyOpen.onchange()}
    if (place !== campusPlace && selectedCategory !== '全部') selectCategory(place.note.category);
    showMap();
    if(!mapElement.closest('dialog')) mapElement.scrollIntoView({ block: 'center' });
    const marker = firstMarkerByPlaceId.get(place.id);
    if (!marker) return;
    map.setView(marker.getLatLng(), 17, { animate: false });
    marker.openPopup();
    mapElement.focus({ preventScroll: true });
  });

  function showMap() {
    if (map) return;
    if (!window.L) {
      mapElement.textContent = '地图暂时无法加载。';
      return;
    }
    initMap();
    renderMap();
    if (selectedCategory === '全部') showCampus();
    else fitPlaces();
  }

  const centerButton = document.querySelector('#map-campus');
  const schoolChoice = document.querySelector('#school-choice');
  for (const school of schools) {
    schoolChoice.add(new Option(school.code+' · '+school.name,school.code));
  }
  function updateSchoolLabel() {
    centerButton.textContent = activeSchool.code+' 居中';
    centerButton.title = '以'+activeSchool.name+'为中心';
    schoolChoice.value = activeSchool.code;
  }
  updateSchoolLabel();
  schoolChoice.parentElement.hidden = schools.length < 2;

  document.addEventListener('my-school',event=>{

    if(!event.detail||!schools.some(s=>s.code===event.detail)||activeSchool.code===event.detail)return;
    schoolChoice.value=event.detail;
    changeSchool(false);
  });
  schoolChoice.onchange=()=>{changeSchool(true)};
  function changeSchool(center) {
    const school = schools.find(s => s.code === schoolChoice.value);
    if (!school) return;
    activeSchool = school;
    try { localStorage.setItem('mlSchool',school.code); } catch {}
    campusPlace = places[0] = originPlace(school);
    updateSchoolLabel();
    render();
    if (map) { map.closePopup(); renderMap(); } else if(center)showMap();
    if(center||map)showCampus();
  };
  centerButton.addEventListener('click', () => {
    showMap();
    showCampus();
  });
  document.querySelector('#map-all').addEventListener('click', () => {
    const shouldFit = !map || selectedCategory === '全部';
    selectCategory('全部');
    if (shouldFit) {
      showMap();
      fitPlaces();
    }
  });
  const locate=document.querySelector('#locate'), nearby=document.querySelector('#nearby');
  let myPosition=null, myMarker=null, requestNo=0;
  function nearbyResults(){
    if(!myPosition)return;
    const spots=[];
    for(const place of visiblePlaces()){
      if(place===campusPlace||!place.points.length)continue;
      const meters=Math.min(...place.points.map(pt=>myPosition.distanceTo(pt.coordinates)));
      if(meters<=3000)spots.push([place,meters]);
    }
    nearby.textContent='3 公里内 · '+spots.length+' 个地点（直线距离）';
    for(const [place,meters] of spots){
      nearby.append(button(place.title+' · '+routeDistance(meters),()=>openNote(place.note)));
    }
  }
  locate.onclick=()=>{
    showMap();
    if(!map)return;
    const seq=++requestNo;
    if(myMarker||locate.getAttribute('aria-pressed')==='true'){
      myMarker?.remove();myPosition=myMarker=null;nearby.replaceChildren();
      locate.textContent='◎ 我的位置';locate.setAttribute('aria-pressed','false');return;
    }
    if(!navigator.geolocation){nearby.textContent='浏览器不支持定位';return}
    locate.textContent='取消定位';locate.setAttribute('aria-pressed','true');
    nearby.textContent='正在获取位置，仅用于本页显示。';
    navigator.geolocation.getCurrentPosition(pos=>{
      if(seq!==requestNo)return;
      myPosition=L.latLng(pos.coords.latitude,pos.coords.longitude);
      myMarker=L.circleMarker(myPosition,{radius:9,color:'#fff',weight:3,fillColor:'#1675df',fillOpacity:1}).addTo(map).bindTooltip('你的位置',{permanent:true,direction:'top'});
      map.setView(myPosition,15);
      locate.textContent='隐藏定位';nearbyResults();
      mapElement.scrollIntoView({block:'center'});
    },err=>{
      if(seq!==requestNo)return;
      locate.textContent='◎ 我的位置';locate.setAttribute('aria-pressed','false');
      nearby.textContent=err.code===1?'定位未获授权，可在浏览器网站设置中允许。':'无法获取位置，请稍后再试。';
    },{timeout:12000,maximumAge:60000});
  };
  document.addEventListener('catalog-change',()=>{
    places.splice(1,places.length-1,...mapData.entries.filter(e=>e.id!==campus.id).map(e=>({...e,note:notesByTitle.get(e.title)})));
    if(map)renderMap();
  });
  updateCounts();

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      showMap();
    });
    observer.observe(mapElement);
  } else showMap();
})();
