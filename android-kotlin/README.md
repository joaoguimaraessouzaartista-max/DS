# DS Multimedia Cockpit — APK Android

O workflow [`Build DS Cockpit APK`](../.github/workflows/build-apk.yml) compila a interface web, inclui os ficheiros resultantes no APK e publica `DS-Cockpit-APK` como artefacto do GitHub Actions.

## Instalar através de um pendrive

1. No GitHub, abra **Actions > Build DS Cockpit APK**, escolha uma execução concluída e descarregue o artefacto `DS-Cockpit-APK`.
2. Extraia o ZIP do artefacto e copie `DS-Cockpit-offline.apk` para o pendrive.
3. Ligue o pendrive à multimédia Android, abra o gestor de ficheiros e instale o APK. Se solicitado, permita a instalação de aplicações dessa origem.

O APK é assinado para instalação de teste e funciona em dispositivos Android 8.0 (API 26) ou superior. A interface e os ficheiros incluídos no APK abrem sem ligação à internet; mapas, navegação externa e outros serviços online continuam a precisar de ligação.
