import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Focus, Minus, Plus } from "lucide-react";

const point = item => [item.lat, item.lng];

export default function StoreMap({ origin, stores, selected, select, route }) {
  const root = useRef(null);
  const view = useRef(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const map = L.map(root.current, {
      zoomControl: false, scrollWheelZoom: false, maxZoom: 19,
      fadeAnimation: false, zoomAnimation: false,
    });
    function fit(all = false) {
      map.invalidateSize();
      const visible = all ? stores : stores.slice(0,6);
      map.fitBounds(view.current?.line?.getBounds() || [point(origin), ...visible.map(point)], {
        paddingTopLeft: [50,94], paddingBottomRight: [66,40], maxZoom: 17, animate: false
      });
    }
    fit();
    map.attributionControl.setPrefix(false);
    const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19
    }).addTo(map);
    tiles.on("tileerror", () => setOffline(true));
    tiles.on("load", () => setOffline(!tiles.getContainer().querySelector(".leaflet-tile-loaded")));
    L.marker(point(origin), {
      icon: L.divIcon({ className: "locator-dot", iconSize: [17,17] }),
      title: origin.label, keyboard: false, interactive: false
    }).addTo(map);
    const pins = stores.map((s, i) => {
      const pin = L.marker(point(s), {
        title: s.address || s.name, riseOnHover: true,
        icon: L.divIcon({ className: "locator-pin", html: "<span>" + (i+1) + "</span>", iconSize:[34,34], iconAnchor:[17,40] })
      }).addTo(map).on("click", () => select(i));
      pin.getElement().setAttribute("aria-label", (i+1) + ". " + s.name+" "+s.address);
      return pin;
    });
    const observer = new ResizeObserver(()=>fit());
    observer.observe(root.current);
    view.current = { map, pins, fit };
    return () => { observer.disconnect(); map.remove(); view.current = null; };
  }, [origin, stores, select]);

  useEffect(() => {
    const { pins, map } = view.current;
    pins.forEach((pin,i) => {
      pin.setZIndexOffset(i === selected ? 500 : 0);
      pin.getElement().classList.toggle("is-current", i === selected);
      pin.getElement().setAttribute("aria-pressed", String(i === selected));
    });
    if (pins[selected]) map.panInside(pins[selected].getLatLng(), {
      paddingTopLeft: [40,68], paddingBottomRight: [65,42], animate:false
    });
  }, [selected, stores, origin, select]);

  useEffect(()=>{
    const state=view.current;
    if (!route) return;
    const layers=L.layerGroup().addTo(state.map);
    L.polyline(route,{color:"#fff",weight:9,opacity:.92}).addTo(layers);
    state.line=L.polyline(route,{color:"#145fcb",weight:5,opacity:.96}).addTo(layers);
    state.fit();
    return ()=>{
      if (!state.line) return;
      state.line=null;
      if (view.current===state) {layers.remove();state.fit();}
    };
  },[route,origin,stores,select]);

  return <div className="locator-map">
    <div ref={root} className="locator-canvas" role="region" aria-label="Bản đồ cửa hàng"/>
    <div className="locator-legend"><span/>{origin.gps ? "Vị trí của bạn" : "Điểm xuất phát"}</div>
    <div className="locator-zoom">
      <button aria-label="Phóng to" onClick={() => view.current.map.zoomIn()}><Plus/></button>
      <button aria-label="Thu nhỏ" onClick={() => view.current.map.zoomOut()}><Minus/></button>
      <button aria-label="Xem toàn khu vực" onClick={() => view.current.fit(true)}><Focus/></button>
    </div>
    {offline && <p className="locator-error">Nền bản đồ chưa tải được. Bạn vẫn có thể mở Google Maps.</p>}
  </div>;
}
