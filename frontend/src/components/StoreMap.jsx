import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Focus, Minus, Plus } from "lucide-react";

const point = item => [item.lat, item.lng];

export default function StoreMap({ origin, stores, selected, select }) {
  const root = useRef(null);
  const view = useRef(null);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const map = L.map(root.current, {
      zoomControl: false, scrollWheelZoom: false, maxZoom: 19,
      fadeAnimation: false, zoomAnimation: false,
    });
    function fit() {
      map.invalidateSize();
      map.fitBounds([point(origin), ...stores.map(point)], {
        paddingTopLeft: [45,68], paddingBottomRight: [64,40], maxZoom: 16, animate: false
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
        title: s.name, riseOnHover: true,
        icon: L.divIcon({ className: "locator-pin", html: "<span>" + (i+1) + "</span>", iconSize:[36,36], iconAnchor:[18,18] })
      }).addTo(map).on("click", () => select(i));
      pin.getElement().setAttribute("aria-label", (i+1) + ". " + s.name);
      return pin;
    });
    const observer = new ResizeObserver(fit);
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
  }, [selected, stores]);

  return <div className="locator-map">
    <div ref={root} className="locator-canvas" role="region" aria-label="Bản đồ cửa hàng"/>
    <div className="locator-legend"><span/>{origin.gps ? "Vị trí của bạn" : "Điểm xuất phát"}</div>
    <div className="locator-zoom">
      <button aria-label="Phóng to" onClick={() => view.current.map.zoomIn()}><Plus/></button>
      <button aria-label="Thu nhỏ" onClick={() => view.current.map.zoomOut()}><Minus/></button>
      <button aria-label="Xem toàn khu vực" onClick={() => view.current.fit()}><Focus/></button>
    </div>
    {offline && <p className="locator-error">Nền bản đồ chưa tải được. Bạn vẫn có thể mở Google Maps.</p>}
  </div>;
}
