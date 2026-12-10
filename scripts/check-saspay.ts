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
      client.getMyRates(),
    ]);

    const payinByCountry = new Map<string, string[]>();
    for (const r of rates) {
      if (r.payin && r.payin.available === false) continue;
      const key = `${r.country_code} (${r.country_name} · ${r.currency})`;
      const list = payinByCountry.get(key) || [];
      list.push(`${r.network_code} [${r.network_name}${r.payin?.otp_required ? ', OTP' : ''}]`);
      payinByCountry.set(key, list);
    }

    console.log(`Pays ISO référencés via GET /countries/ : ${countries.length}`);
    console.log(`Pays actifs en encaissement via GET /pricing/my-rates/ : ${payinByCountry.size}`);
    for (const [label, nets] of payinByCountry.entries()) {
      console.log(`  - ${label} -> ${nets.join(', ')}`);
    }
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
