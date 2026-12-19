# DS Multimedia Cockpit — Pacote Android Studio (Kotlin Offline)

Este pacote ZIP já inclui o projeto **Android Studio em Kotlin (Jetpack Compose)** completo **COM todos os arquivos compilados, efeitos sonoros, músicas, imagens, showroom 3D, mapa offline e o vídeo da Página 11** já embutidos dentro de `app/src/main/assets/www/`.

**Não precisa de nenhum link externo para gerar ou rodar o APK.**

## Como gerar o APK no Android Studio

1. Extraia este arquivo ZIP no seu computador.
2. Abra a pasta `android-kotlin/` no **Android Studio**.
3. Aguarde a sincronização automática do Gradle.
4. No menu superior, clique em **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
5. O arquivo `.apk` pronto estará em:
   `app/build/outputs/apk/debug/app-debug.apk`

## O que já está pronto neste ZIP
- App **100% offline** via `CockpitWebViewClient` com suporte a HTTP `Range 206 Partial Content` (loop contínuo suave do vídeo MP4 e áudios MP3/WAV sem travar)
- `noCompress` configurado para `.mp4`, `.mp3`, `.wav`, `.png`, `.jpg`, `.webp`
- Reprodução automática de som e vídeo (`mediaPlaybackRequiresUserGesture = false`)
- Tela cheia imersiva (mantém a tela acesa para uso automotivo)
- Suporte a rotação vertical/horizontal e ícone do app incluído
- Roteamento nativo para Google Maps e Waze e permissões de GPS
