export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { APP_BUILD, APP_NAME, APP_VERSION } from "@/lib/version";

// Version de l'application : pour savoir quelle version tourne sur le site.
// Affiche aussi le commit Git du déploiement Vercel (7 premiers caractères).
// CORS ouvert : la page de chargement de l'APK (fichier local) peut ainsi faire
// un VRAI test de disponibilité (lire le statut HTTP) au lieu d'un test no-cors
// opaque qui ne voit pas les erreurs 404/500 (rapport de Claude).
function corsHeaders() {
  return { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, OPTIONS", "Access-Control-Max-Age": "86400" };
}
export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders() });
}
export async function GET() {
  const sha = process.env.VERCEL_GIT_COMMIT_SHA || "";
  return NextResponse.json({
    ok: true,
    app: APP_NAME,
    version: APP_VERSION,
    build: APP_BUILD,
    label: `Version ${APP_VERSION} — Build ${APP_BUILD}`,
    commit: sha ? sha.slice(0, 7) : null,
    environment: process.env.VERCEL_ENV || "local",
  }, { headers: corsHeaders() });
}
