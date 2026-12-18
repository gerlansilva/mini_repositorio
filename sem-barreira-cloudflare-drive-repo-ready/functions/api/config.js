import { json } from "../_lib/http.js";
import { driveConfig } from "../_lib/google.js";

export async function onRequestGet({ env }) {
  const drive = await driveConfig(env).catch(() => ({ hasClientId: false, hasClientSecret: false, clientId: "" }));
  return json({
    drive: {
      pdfsFolderId: env.DRIVE_PDFS_FOLDER_ID || "1crGud0x3BzBdfjQmuLzoZCpWQLNKdvRH",
      coversFolderId: env.DRIVE_CAPAS_FOLDER_ID || "15i-u7YP80ufKZyyxMG6Nfeaa_StXPFZd",
      backupCatalogFolderId: env.DRIVE_BACKUP_CATALOGO_FOLDER_ID || "1Abfo-U7hPHEuwazaAJ4RTJMKr1yxRxhJ",
      backupSheetsFolderId: env.DRIVE_BACKUP_PLANILHAS_FOLDER_ID || "1gaVbnfzzWOmdFPRmUE6UvBkHkJNg0fcA"
    },
    driveEnv: {
      hasClientId: drive.hasClientId,
      hasClientSecret: drive.hasClientSecret,
      clientId: drive.clientId || ""
    },
    legacyCatalogUrl: env.LEGACY_CATALOG_URL || "https://sembarreira.netlify.app/api/livros"
  });
}
