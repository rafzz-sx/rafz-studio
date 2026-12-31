# Rafz Studio

Launcher unificado multiplataforma em **Monorepo** (`npm workspaces`) para distribuir, verificar (`SHA-256`), atualizar com **salto direto de versão (Direct-to-Latest)** e executar os jogos e aplicativos oficiais do estúdio em **Windows** e **Android** usando GitHub Raw + GitHub Releases.

## Jogos e Apps Conectados (v1.0.0)

| Projeto | ID no Catálogo | Plataformas | Pasta Original |
| --- | --- | --- | --- |
| **ANTI MAFIA** | `anti-mafia` | Windows (`AntiMafia.exe`) | `C:\Projetos\jogo` |
| **F1 Monza Simulator** | `f1-monza-simulator` | Windows (`F1_Monza_Simulator.exe`) | `C:\Projetos\jogo-corrida` |
| **Chess Assist** | `chess-assist` | Windows (`ChessAssist.exe`) + Android (`com.chessassist.app`) | `C:\Users\perei\OneDrive\Documentos\VSCODE\chess_assistant` |
| **Brasil VPN Guardian** | `brasil-vpn-guardian` | Windows (`BrasilVPNGuardian.exe`) + Android (`com.rafz.brasilvpnguardian`) | `C:\Users\perei\OneDrive\Documentos\VSCODE\programa` |

Cada pasta acima contém um guia `RAFZ_STUDIO_PUBLISH.md` com o comando exato de publicação de novas versões.

---

## 1. Publicar uma atualização (1 comando)

Após gerar o novo `.exe` ou `.apk` na pasta do projeto:

```powershell
node scripts/publish-release.mjs `
  --app anti-mafia `
  --platform windows `
  --version 1.1.0 `
  --file "C:\Projetos\jogo\build\AntiMafia.exe" `
  --title "Título da atualização" `
  --notes "Novidade 1|Novidade 2"
```

O script empacota automaticamente o `.zip`, calcula `SHA-256` e `fileSizeBytes`, cria a release no GitHub (`rafzz-sx/rafz-studio`), atualiza `catalog/catalog.json` (versão, Visão Geral e Novidades) e faz `git push` para `main`.

*(Você também pode abrir o **Dev Release Helper** oculto pressionando `Ctrl + Shift + D` dentro do Rafz Studio Desktop.)*

---

## 2. Compilar o Launcher

- **Desktop Windows (instalador `.exe` + portátil):**
  ```powershell
  npm run dist:desktop
  ```
  Saída: `apps/desktop/release/Rafz-Studio-Setup-1.0.0-x64.exe` e `Rafz-Studio-Portable-1.0.0-x64.exe`.

- **Mobile Android (`.apk`):**
  ```powershell
  npm run sync:mobile
  cd apps/mobile/android
  .\gradlew.bat assembleDebug
  ```
  Saída: `apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`.

- **Verificações:**
  ```powershell
  npm run test
  npm run typecheck
  npm run build
  ```
