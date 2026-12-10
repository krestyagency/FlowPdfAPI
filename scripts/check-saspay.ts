import { env } from '../src/server/config/env.ts';
import { SasPayClient, SasPayApiError } from '../src/server/utils/saspayClient.ts';

async function main() {
  console.log('=== Vérification de la configuration SasPay ===');
  console.log(`Base URL : ${env.saspayBaseUrl}`);
  console.log(`APP_URL  : ${env.appUrl}`);
  console.log(`Webhook  : ${env.appUrl}/api/payments/saspay/webhook`);

  if (!env.saspayApiKey) {
    console.error('ERREUR : SASPAY_API_KEY est vide.');
    process.exit(1);
  }

  const keyPrefix = env.saspayApiKey.slice(0, 8);
  const mode = env.saspayApiKey.startsWith('sk_live_')
    ? 'PRODUCTION (sk_live_...)'
    : env.saspayApiKey.startsWith('sk_test_')
      ? 'SANDBOX / TEST (sk_test_...)'
      : 'FORMAT PERSONNALISÉ';

  console.log(`Clé API  : ${keyPrefix}... (${mode})`);
  console.log(
    `Webhook Secret : ${env.saspayWebhookSecret ? 'configuré' : 'NON CONFIGURÉ (requis en production)'}`
  );

  const client = new SasPayClient();
  try {
    const [countries, rates] = await Promise.all([
      client.getCountries(),
      client.getMyRates().catch((err) => ({ error: err instanceof Error ? err.message : String(err) })),
    ]);

    console.log(`Pays disponibles via GET /countries/ : ${countries.length}`);
    for (const country of countries.slice(0, 6)) {
      const networks = (country.networks || country.providers || [])
        .map((n) => n.name || n.code)
        .filter(Boolean)
        .join(', ');
      console.log(`  - ${country.code} (${country.name})${networks ? ` -> ${networks}` : ''}`);
    }
    console.log('Tarifs marchand (/pricing/my-rates/) :', JSON.stringify(rates));
    console.log('Connexion SasPay OK.');
  } catch (err) {
    if (err instanceof SasPayApiError) {
      console.error(`Échec API SasPay (HTTP ${err.httpStatus}, code=${err.code}) : ${err.message}`);
    } else {
      console.error('Échec inattendu :', err instanceof Error ? err.message : String(err));
    }
    process.exit(1);
  }
}

main();
