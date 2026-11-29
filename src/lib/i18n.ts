export type LangCode = 'en' | 'hi' | 'ja';

export interface TranslationBundle {
  code: LangCode;
  label: string;
  statusTag: string;
  stationName: string;
  returnHome: string;
  goBack: string;
  audioMuted: string;
  audioActive: string;
  calmOn: string;
  calmOff: string;
  offlineBanner: string;
  headlinePrefix: string;
  headlineSuffix: string;
  explanation: string;
  suggestedPatchTitle: string;
  noExactGuess: string;
  searchPlaceholder: string;
  availableRoutesLabel: string;
  receiverTitle: string;
  targetHint: string;
  autoSweep: string;
  stepDown: string;
  stepUp: string;
  signalLocked: string;
  signalDrifting: string;
  secretChannelUnlocked: string;
  morseKeyLabel: string;
  downloadKeepsake: string;
  transcriptTitle: string;
  transcriptLockedHint: string;
  revealTranscript: string;
  guestbookTitle: string;
  guestbookSubtitle: string;
  callsignLabel: string;
  noteLabel: string;
  submitNote: string;
  submittingNote: string;
  visitMemoryFirst: string;
  visitMemoryRepeat: string;
  priorDetoursLabel: string;
}

export const TRANSLATIONS: Record<LangCode, TranslationBundle> = {
  en: {
    code: 'en',
    label: 'EN',
    statusTag: 'HTTP 404 · Route Not Found',
    stationName: 'Meridian Relay 404',
    returnHome: 'Return Home',
    goBack: 'Previous Route',
    audioMuted: 'Audio Muted',
    audioActive: 'Audio On',
    calmOn: 'Calm Mode On',
    calmOff: 'Calm Mode',
    offlineBanner: 'Offline battery mode — cached 404 relay active',
    headlinePrefix: 'No cable is patched to',
    headlineSuffix: 'right now.',
    explanation:
      'That address does not exist on this station, or the line drifted off-band. You can step straight back to the surface lobby below, or sweep the dial to recover the night operator’s last transmission on this frequency.',
    suggestedPatchTitle: 'Did you mean one of these working routes?',
    noExactGuess: 'No close typo match — pick any live route or search below.',
    searchPlaceholder: 'Search working routes (e.g. archive, map, credits)...',
    availableRoutesLabel: 'Working surface destinations',
    receiverTitle: 'Sub-Band Receiver',
    targetHint: 'Target resonance',
    autoSweep: 'Sweep to Signal',
    stepDown: '-0.05 MHz',
    stepUp: '+0.05 MHz',
    signalLocked: 'SIGNAL LOCKED',
    signalDrifting: 'CARRIER DRIFTING',
    secretChannelUnlocked: 'Vault Channel 40.40 Unlocked',
    morseKeyLabel: 'Tap SOS Key (S)',
    downloadKeepsake: 'Download Signal Receipt (SVG)',
    transcriptTitle: 'Recovered Operator Dispatch',
    transcriptLockedHint: 'Sweep the receiver dial within ±0.15 MHz of target resonance to decode the tape loop.',
    revealTranscript: 'Decode Immediately',
    guestbookTitle: 'Guestbook of the Lost',
    guestbookSubtitle: 'Leave a short note for the next traveler who drifts onto an empty URL.',
    callsignLabel: 'Callsign or Name',
    noteLabel: 'Note for the next lost visitor',
    submitNote: 'Stamp Logbook',
    submittingNote: 'Stamping...',
    visitMemoryFirst: 'First time off-band tonight. The night operator has opened a fresh tape.',
    visitMemoryRepeat: 'Detours logged on this receiver tonight:',
    priorDetoursLabel: 'Recent lost frequencies',
  },
  hi: {
    code: 'hi',
    label: 'हिन्दी',
    statusTag: 'HTTP 404 · पृष्ठ नहीं मिला',
    stationName: 'मेरिडियन रिले 404',
    returnHome: 'मुख्य पृष्ठ पर लौटें',
    goBack: 'पिछला मार्ग',
    audioMuted: 'ध्वनि बंद',
    audioActive: 'ध्वनि चालू',
    calmOn: 'शांत मोड चालू',
    calmOff: 'शांत मोड',
    offlineBanner: 'ऑफ़लाइन बैटरी मोड — स्थानीय 404 रिले सक्रिय',
    headlinePrefix: 'यह मार्ग उपलब्ध नहीं है:',
    headlineSuffix: '',
    explanation:
      'आपने जो पता खोला है वह इस स्टेशन पर मौजूद नहीं है। आप नीचे दिए गए सुरक्षित बटन से तुरंत होमपेज पर लौट सकते हैं, या रेडियो डायल घुमाकर इस फ़्रीक्वेंसी का अंतिम संदेश सुन सकते हैं।',
    suggestedPatchTitle: 'क्या आप इनमें से किसी सही पृष्ठ पर जाना चाहते थे?',
    noExactGuess: 'कोई सटीक मिलान नहीं मिला — नीचे से कोई सही मार्ग चुनें।',
    searchPlaceholder: 'सही पृष्ठ खोजें (जैसे archive, map, about)...',
    availableRoutesLabel: 'सक्रिय स्टेशन मार्ग',
    receiverTitle: 'सब-बैंड रिसीवर',
    targetHint: 'लक्ष्य फ़्रीक्वेंसी',
    autoSweep: 'सिग्नल पर ट्यून करें',
    stepDown: '-0.05 MHz',
    stepUp: '+0.05 MHz',
    signalLocked: 'सिग्नल लॉक हो गया',
    signalDrifting: 'सिग्नल खोजा जा रहा है',
    secretChannelUnlocked: 'गुप्त चैनल 40.40 अनलॉक',
    morseKeyLabel: 'SOS कुंजी दबाएँ (S)',
    downloadKeepsake: 'सिग्नल रसीद डाउनलोड करें (SVG)',
    transcriptTitle: 'प्राप्त ऑपरेटर संदेश',
    transcriptLockedHint: 'संदेश पढ़ने के लिए डायल को लक्ष्य फ़्रीक्वेंसी के ±0.15 MHz के भीतर लाएँ।',
    revealTranscript: 'सीधे संदेश पढ़ें',
    guestbookTitle: 'भटके यात्रियों की लॉगबुक',
    guestbookSubtitle: 'अगले भटके हुए यात्री के लिए एक छोटा संदेश छोड़ें।',
    callsignLabel: 'आपका नाम या कॉलसाइन',
    noteLabel: 'अगले यात्री के लिए संदेश',
    submitNote: 'लॉगबुक में दर्ज करें',
    submittingNote: 'दर्ज हो रहा है...',
    visitMemoryFirst: 'आज रात पहली बार आप इस भूली हुई लाइन पर पहुँचे हैं।',
    visitMemoryRepeat: 'इस रिसीवर पर दर्ज भटके हुए दौरे:',
    priorDetoursLabel: 'पिछली खोई हुई फ़्रीक्वेंसी',
  },
  ja: {
    code: 'ja',
    label: '日本語',
    statusTag: 'HTTP 404 · ページが見つかりません',
    stationName: 'メリディアン中継局 404',
    returnHome: 'ホームへ戻る',
    goBack: '前のページ',
    audioMuted: '消音中',
    audioActive: '音声オン',
    calmOn: '静止モード中',
    calmOff: '静止モード',
    offlineBanner: 'オフライン電源モード — キャッシュ済み404中継が稼働中',
    headlinePrefix: '次のルートには回線が接続されていません:',
    headlineSuffix: '',
    explanation:
      '指定されたURLは存在しないか、別の周波数へ移動しました。下の「ホームへ戻る」からすぐに安全なページへ戻れます。ダイヤルを合わせて最後の通信記録を復元することもできます。',
    suggestedPatchTitle: 'こちらの有効なルートをお探しですか？',
    noExactGuess: '近い候補が見つかりませんでした。下の有効なルートからお選びください。',
    searchPlaceholder: '有効なルートを検索 (archive, map, about)...',
    availableRoutesLabel: '稼働中のルート一覧',
    receiverTitle: 'サブバンド受信機',
    targetHint: '共振周波数',
    autoSweep: '自動同調する',
    stepDown: '-0.05 MHz',
    stepUp: '+0.05 MHz',
    signalLocked: '信号ロック完了',
    signalDrifting: 'キャリア探索中',
    secretChannelUnlocked: '隠しチャンネル 40.40 解除',
    morseKeyLabel: 'SOSキーを押す (S)',
    downloadKeepsake: '受信証明カードを保存 (SVG)',
    transcriptTitle: '復元された夜勤オペレーター記録',
    transcriptLockedHint: '目標周波数の ±0.15 MHz 以内にダイヤルを合わせると記録が復号されます。',
    revealTranscript: '記録を直接表示',
    guestbookTitle: '迷子のゲストブック',
    guestbookSubtitle: '次にこの存在しないURLへ迷い込む誰かへメモを残しましょう。',
    callsignLabel: 'コールサイン / お名前',
    noteLabel: '次の訪問者へのメモ',
    submitNote: '記録帳に書き込む',
    submittingNote: '送信中...',
    visitMemoryFirst: '今夜初めての圏外アクセスです。新しい記録テープが装填されました。',
    visitMemoryRepeat: '今夜この受信機で記録された迷子回数:',
    priorDetoursLabel: '過去の未接続ルート',
  },
};
