export async function simulatedService(url, options, calls) {
  const engine = url.searchParams.get("engine");
  calls.push(engine || url.hostname);
  const coords = { latitude: 16.061, longitude: 108.21 };
  if (url.hostname === "ai.invalid") {
    const { model } = JSON.parse(options.body);
    const payload =
      model === "vision-test"
        ? {
            fields: {
              serialNumber: "OCR-2026",
              productName: "Galaxy S24",
              warrantyProvider: "FPT Shop",
            },
            review: ["Kiểm tra ngày mua"],
          }
        : { summary: "Màn hình nhấp nháy khi sạc.", questions: ["Đã thử bộ sạc khác chưa?"] };
    return Response.json({ choices: [{ message: { content: JSON.stringify(payload) } }] });
  }
  if (url.hostname === "places.googleapis.com")
    return Response.json({
      places: [
        {
          displayName: { text: "FPT Shop" },
          formattedAddress: "12 Hàm Nghi",
          rating: 4.6,
          userRatingCount: 325,
          location: coords,
          googleMapsUri: "https://maps.google.com/",
        },
      ],
    });
  if (url.hostname === "www.searchapi.io" && engine === "google_maps")
    return Response.json({
      local_results: [
        {
          title: "FPT Shop",
          address: "12 Hàm Nghi, Đà Nẵng",
          place_id: "test-id",
          gps_coordinates: coords,
          rating: 4.6,
          reviews: 325,
        },
      ],
    });
  if (url.hostname === "www.searchapi.io" && engine === "google_maps_reviews")
    return Response.json({
      reviews: [
        { review_id: "x", rating: 2, text: "Chờ linh kiện bảo hành quá lâu" },
        { review_id: "y", rating: 4, text: "Nhân viên hỗ trợ đổi trả" },
        { review_id: "z", rating: 5, text: "Nhân viên rất tốt" },
      ],
    });
  if (url.hostname === "news.google.com" && /Pixel.*8/i.test(url.searchParams.get("q"))) {
    return new Response(`<rss><channel><item>
      <title>Pixel 8 battery issue after update</title><source>QA News</source>
      <link>https://example.org/pixel-8</link><pubDate>${new Date().toUTCString()}</pubDate>
    </item></channel></rss>`);
  }
  // Offline news and device insights still need to handle the no-results path.
  return new Response("", { status: 503 });
}

// Installed in each isolated Chrome document before React starts.
export function browserServices() {
  navigator.geolocation.getCurrentPosition = (success) =>
    queueMicrotask(() => success({ coords: { latitude: 16.06, longitude: 108.21, accuracy: 5 } }));
  const real = window.fetch.bind(window);
  window.fetch = async (url, options) => {
    const target = new URL(url, location.href);
    if (target.origin === location.origin) return real(url, options);
    if (target.hostname === "photon.komoot.io") {
      const shop = target.searchParams.has("bbox") && target.searchParams.has("lat");
      return Response.json({
        features: (shop ? [1, 2] : [0]).map((i) => ({
          geometry: { type: "Point", coordinates: [108.21, 16.06 + i * 0.001] },
          properties: {
            name: shop ? "FPT Shop" : "Đà Nẵng",
            countrycode: "VN",
            city: "Đà Nẵng",
            osm_key: shop ? "shop" : "place",
            osm_type: "N",
            osm_id: i + 10,
            housenumber: String(11 + i),
            street: "Hàm Nghi",
          },
        })),
      });
    }
    if (["router.project-osrm.org", "routing.openstreetmap.de"].includes(target.hostname)) {
      const coordinates = target.pathname
        .split("/")
        .pop()
        .split(";")
        .map((s) => s.split(",").map(Number));
      return Response.json({ routes: [{ geometry: { coordinates }, distance: 900, duration: 180 }] });
    }
    throw Error("External request disabled");
  };
  window.print = () => {
    window.printRequested = true;
  };
}
