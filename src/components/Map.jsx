/* eslint-disable react-refresh/only-export-components */
/* eslint-disable no-underscore-dangle */
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect } from "react";

// Fix icon default leaflet
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

export const parseLocation = (loc) => {
  if (!loc) return null;
  
  // Handle Hex/WKB
  if (typeof loc === "string" && /^[0-9A-F]+$/i.test(loc)) {
    const bytes = new Uint8Array(loc.match(/.{1,2}/g).map(b => parseInt(b, 16)));
    const view = new DataView(bytes.buffer);
    const offset = loc.startsWith("0101000020") ? 9 : 5;
    return { lng: view.getFloat64(offset, true), lat: view.getFloat64(offset + 8, true) };
  }
  
  // Handle String POINT(...)
  if (typeof loc === "string") {
    const m = loc.match(/POINT\s*\(\s*([^\s]+)\s+([^\s]+)\s*\)/i);
    if (m) return { lat: parseFloat(m[2]), lng: parseFloat(m[1]) };
  }
  
  // Handle GeoJSON/Object
  if (typeof loc === "object") {
    return loc.coordinates ? { lat: loc.coordinates[1], lng: loc.coordinates[0] } : loc;
  }
  
  return null;
};

function MapEvents({ setLatLng, center }) {
  const map = useMap();
  useEffect(() => { if (center) map.setView(center, 13); }, [center, map]);
  useMapEvents({ click: (e) => setLatLng && setLatLng(e.latlng) });
  return null;
}

export default function Map({ data = [], setLatLng, selectedMarker }) {
  const center = selectedMarker || parseLocation(data[0]?.location) || { lat: -7.7956, lng: 110.3695 };

  return (
    <MapContainer center={[center.lat, center.lng]} zoom={13} style={{ height: "350px", borderRadius: 8 }}>
      <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
      <MapEvents setLatLng={setLatLng} center={selectedMarker} />
      {data.map((item, i) => {
        const pos = parseLocation(item.location);
        return pos && (
          <Marker key={i} position={[pos.lat, pos.lng]}>
            <Popup>
              <b>{item.nama}</b><br/>{item.alamat}<br/>
              Status: {item.pembayaran?.[0]?.status || "Belum Bayar"}
            </Popup>
          </Marker>
        );
      })}
      {selectedMarker && <Marker position={[selectedMarker.lat, selectedMarker.lng]} />}
    </MapContainer>
  );
}