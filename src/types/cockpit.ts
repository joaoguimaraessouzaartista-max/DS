export const ASSETS = {
  dsLogoSplash: '/assets/aistudio/images__3__32c84b12.jpeg',
  cockpitClockRef:
    '/assets/aistudio/Meta_AI_AQNeU8s714UNiV7-sdxn9AHisHDsyn2Yma0-PNmpiaBC5aGNOruHhrzuiqvDTSbOwUWqNj5cXPvLZa5RDaXgpf_S_20261208_234138_863bd3c7.jpg',
  cockpitSpeedRef:
    '/assets/aistudio/Meta_AI_AQN3OgJ7ffjO6x_D51vV2hIxzBN7VSQFi8QK5gL-sSJsgUhX8j6jOQZ4RwrdYohE4r6d3gnfA9iGDqBteRSCROvN_20261208_234134_d45dc522.jpg',
  cockpitMediaRef:
    '/assets/aistudio/Meta_AI_AQPrDW4GRfS00pa9ZFzX2K-KSrEjVGqwbDO2Wf5Nyr8hItBlf3Z9k7k9LoI-QsvU48q-4nBUPAez8mKY0n38rUKd_20261208_202304_22294e8b.jpg',
  cockpitCarFrame: '/assets/aistudio/IMG_20261208_232348_9fdfa575.jpg',
  cockpitAppsFrame:
    '/assets/aistudio/Meta_AI_AQOiBHgvwyyS0eW-38MpoNiJ-fwa3Rdc_JFmsNpAwezGAZ58ESTs0sJSzmmpM_VGjXiMPXTnQgLislsVwhjqZBMW_20261209_000602_5a772f45.jpg',
  dsCarIcon: '/assets/aistudio/e1ae0600-ef60-4091-8f4c-2d971c145b59_6c13ae92.png',
  dsCarRear: '/assets/aistudio/ds5_rear_cutout.png',
  page9CarCockpit:
    '/assets/aistudio/Meta_AI_AQNBQdwiuvCNdKxxPLC4e2sW38TAJVH9ZkAhkBNi91ZALKdjiM1JXDcrGcT0GJIxlBHSPDFXq6riT9SS0wqlNY6d_20261208_200839_0c5fe794.jpg',
  page10CarProfile: '/assets/aistudio/e1ae0600-ef60-4091-8f4c-2d971c145b59_6c13ae92.png',
  introFilm: '/assets/aistudio/Introfilm_Citro_n_DS5_480P__096508c0.mp4',
  capa1Music: '/assets/aistudio/musica1_680b541d.wav',
  capa1WelcomeVoice: '/assets/aistudio/mo_a_aviao_b73ca803.wav',
  uiToneSound: '/assets/aistudio/mixkit-retro-confirmation-tone-2860_a6815b6d.wav',
  ferrariEngineSound:
    '/assets/aistudio/Ferrari_360_Modena_no_t_nel_Ayrton_Senna_em_S_o_Paulo_-_O_ronco_mais_lindo_do_mundo_MP3_128K__f2c594d3.mp3',
  ferrari458EngineSound:
    '/assets/aistudio/SOM_ACELERA__O_FERRARI_458__Gil_Fran_a_Efeitos_e_Sons__MP3_128K__50ae9355.mp3',
  accelEffectEngineSound:
    '/assets/aistudio/CARRO_ACELERANDO__udio_efeito____MP3_128K__72da5523.mp3',
  dsSurvoltEngineSound:
    '/assets/aistudio/Sounds_of_Driveclub__DS__Citro_n__Survolt__4K__MP3_128K__674d0d72.mp3',
} as const;

export type EngineSoundId = 'ferrari360' | 'ferrari458' | 'carroAcelerando' | 'dsSurvolt';

export type FaceId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

export interface FaceMeta {
  id: FaceId;
  label: string;
}

export const FACES: FaceMeta[] = [
  { id: 0, label: 'DS Logo' },
  { id: 1, label: 'Carro & Hora' },
  { id: 2, label: 'Velocímetro' },
  { id: 3, label: 'Mídia' },
  { id: 4, label: 'Mapa' },
  { id: 5, label: 'Apps 1' },
  { id: 6, label: 'Apps 2' },
  { id: 7, label: 'Sistema' },
  { id: 8, label: 'DS5 Cockpit' },
  { id: 9, label: 'DS5 Perfil' },
  { id: 10, label: 'Filme DS5' },
  { id: 11, label: 'DS5 3D' },
  { id: 12, label: 'Galeria' },
];

export type GearMode = 'P' | 'R' | 'N' | 'D';
export type DriveMode = 'ECO' | 'NORMAL' | 'SPORT';

export interface SystemSettings {
  use24Hour: boolean;
  unit: 'km/h' | 'mph';
  brightness: number; // 40 to 100
  uiSoundsEnabled: boolean;
  wifiEnabled: boolean;
  bluetoothEnabled: boolean;
  cabinTempLeft: number;
  cabinTempRight: number;
  fanSpeed: number;
  eqBands: number[]; // 5 bands (-6 to +6)
}

export type ActiveModal =
  | null
  | 'ds-car'
  | 'phone'
  | 'contacts'
  | 'messages'
  | 'radio'
  | 'bluetooth'
  | 'equalizer'
  | 'rear-camera'
  | 'settings'
  | 'wifi'
  | 'obd'
  | 'climate'
  | 'gallery'
  | 'exit-confirm';
