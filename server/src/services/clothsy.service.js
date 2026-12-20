import fs from 'fs';
import { env } from '../config/env.js';

async function uploadLocalImageToClothsy(filePath) {
  const fileBuffer = fs.readFileSync(filePath);
  const blob = new Blob([fileBuffer], { type: 'image/jpeg' });
  const form = new FormData();
  form.append('file', blob, 'shopper.jpg');

  const resp = await fetch(`${env.clothsyBaseUrl}/images`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.clothsyApiKey}` },
    body: form
  });

  if (!resp.ok) {
    throw new Error(`Clothsy image upload failed (${resp.status}): ${await resp.text()}`);
  }
  const data = await resp.json();
  return data.id || data.imageId;
}

export async function runClothsyTryOn({
  personImageUrl,
  personLocalPath,
  garmentImageUrl,
  garmentName,
  consentConfirmed,
  tryOnHistory = []
}) {
  const startedAt = Date.now();
  if (!consentConfirmed) {
    throw new Error('Explicit 18+ adult photo consent is required before running Clothsy Virtual Try-On.');
  }

  // Return cached preview if identical pair already generated (reduces latency)
  const cached = tryOnHistory.find(
    (item) => item.garmentImageUrl === garmentImageUrl && item.personImageUrl === personImageUrl && item.demoMode === !env.clothsyApiKey
  );
  if (cached) {
    return { ...cached, cached: true, latencyMs: Date.now() - startedAt };
  }

  if (!env.clothsyApiKey) {
    return {
      status: 'success',
      demoMode: true,
      cached: false,
      latencyMs: Date.now() - startedAt,
      taskId: `demo_${Date.now()}-${Math.round(Math.random() * 1e3)}`,
      personImageUrl,
      garmentImageUrl,
      resultUrl: garmentImageUrl,
      garmentName,
      disclaimer: 'Demo Preview Mode: Add CLOTHSY_API_KEY in server/.env for live Clothsy AI try-ons. Visual preview only.'
    };
  }

  let shopperRef = personImageUrl;
  if (personLocalPath && fs.existsSync(personLocalPath)) {
    shopperRef = await uploadLocalImageToClothsy(personLocalPath);
  }

  const createResp = await fetch(`${env.clothsyBaseUrl}/tryons`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.clothsyApiKey}`
    },
    body: JSON.stringify({
      person_image: shopperRef,
      garment_image: garmentImageUrl,
      consent: true
    })
  });

  if (!createResp.ok) {
    throw new Error(`Clothsy try-on request failed (${createResp.status}): ${await createResp.text()}`);
  }

  const created = await createResp.json();
  const taskId = created.id || created.taskId;

  for (let i = 0; i < 18; i++) {
    await new Promise((r) => setTimeout(r, 2500));
    const pollResp = await fetch(`${env.clothsyBaseUrl}/tryons/${taskId}`, {
      headers: { Authorization: `Bearer ${env.clothsyApiKey}` }
    });
    if (!pollResp.ok) continue;
    const pollData = await pollResp.json();
    if (pollData.status === 'success' || pollData.status === 'completed') {
      return {
        status: 'success',
        demoMode: false,
        cached: false,
        latencyMs: Date.now() - startedAt,
        taskId,
        personImageUrl,
        garmentImageUrl,
        resultUrl: pollData.resultUrl || pollData.result_url || pollData.outputUrl,
        garmentName,
        disclaimer: 'Generated via Clothsy AI. Visual preview only — not a guarantee of exact size or fit.'
      };
    }
    if (pollData.status === 'failed' || pollData.status === 'error') {
      throw new Error(pollData.error || 'Clothsy try-on generation failed.');
    }
  }

  throw new Error('Clothsy try-on timed out while polling for result.');
}
