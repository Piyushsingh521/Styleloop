export async function getWeatherAdvice(location) {
  if (!location?.trim()) return null;

  try {
    const geoResp = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1`
    );
    if (!geoResp.ok) return null;
    const geo = await geoResp.json();
    const place = geo.results?.[0];
    if (!place) return null;

    const wxResp = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,precipitation&timezone=auto`
    );
    if (!wxResp.ok) return null;
    const wx = await wxResp.json();
    const tempC = wx.current?.temperature_2m;
    const rain = wx.current?.precipitation || 0;

    let layerTip = 'Comfortable mild weather—standard layering works.';
    if (rain > 0.2) {
      layerTip = 'Rain expected—prefer water-resistant outerwear and closed-toe shoes.';
    } else if (typeof tempC === 'number' && tempC < 16) {
      layerTip = `Cool weather (${tempC}°C)—add a blazer, knit, or jacket layer.`;
    } else if (typeof tempC === 'number' && tempC > 28) {
      layerTip = `Warm weather (${tempC}°C)—stick to breathable fabrics and lighter layers.`;
    }

    return { location: place.name, tempC, rainMm: rain, layerTip };
  } catch {
    return null;
  }
}
