import { SupportedLanguage } from '../finance/engine';

export interface LanguageMetadata {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  regionTag: string;
  sampleVoicePrompt: string;
}

export const SUPPORTED_LANGUAGES: LanguageMetadata[] = [
  {
    code: 'en-ZA',
    nativeName: 'English (SA)',
    englishName: 'South African English',
    regionTag: 'Gauteng / National',
    sampleVoicePrompt: 'Sold 35 Full House Kotas and cold drinks today for R 2,450 cash at the stall.',
  },
  {
    code: 'zu-ZA',
    nativeName: 'isiZulu',
    englishName: 'Zulu',
    regionTag: 'KwaZulu-Natal / Gauteng',
    sampleVoicePrompt: 'Ngithenge amafutha okupheka nama-Russian e-Makro ngo R 1,380 ngekhadi.',
  },
  {
    code: 'xh-ZA',
    nativeName: 'isiXhosa',
    englishName: 'Xhosa',
    regionTag: 'Eastern & Western Cape',
    sampleVoicePrompt: 'Ndifumene i-R 1,950 yokuthengisa amagwinya nekofu kusasa nje.',
  },
  {
    code: 'st-ZA',
    nativeName: 'Sesotho',
    englishName: 'Southern Sotho',
    regionTag: 'Free State / Vaal / Soweto',
    sampleVoicePrompt: 'Ke rekile phofo ya papa le nama kwa Boxer ka R 920.',
  },
  {
    code: 'tn-ZA',
    nativeName: 'Setswana',
    englishName: 'Tswana',
    regionTag: 'North West / Tshwane',
    sampleVoicePrompt: 'Re amogetse R 3,200 ya catering ya kopano ya kereke vandag.',
  },
  {
    code: 'af-ZA',
    nativeName: 'Afrikaans',
    englishName: 'Afrikaans',
    regionTag: 'Western & Northern Cape / Gauteng',
    sampleVoicePrompt: 'Betaal R 650 vir krag-eenhede en verpakking by Cash & Carry.',
  },
];

export interface UiDictionary {
  appSubtitle: string;
  navDashboard: string;
  navLedger: string;
  navIngest: string;
  navProTax: string;
  navSecurity: string;
  moneyIn: string;
  moneyInSub: string;
  moneyOut: string;
  moneyOutSub: string;
  whatYouKeep: string;
  whatYouKeepSub: string;
  recordVoiceBtn: string;
  recordVoiceSub: string;
  snapTillSlipBtn: string;
  snapTillSlipSub: string;
  needsQuickCheckTitle: string;
  needsQuickCheckSub: string;
  confirmPostBtn: string;
  rejectBtn: string;
  postedBadge: string;
  reviewBadge: string;
  vatIncludedLabel: string;
  netVatPayableLabel: string;
  tierBasicLabel: string;
  tierProLabel: string;
  proUnlockNotice: string;
  popiaProtectedNotice: string;
}

export const TRANSLATIONS: Record<SupportedLanguage, UiDictionary> = {
  'en-ZA': {
    appSubtitle: 'South African SMME Financial Health & SARS-Ready Bookkeeper',
    navDashboard: 'Cash Snapshot',
    navLedger: 'Money Book & Checks',
    navIngest: 'Voice & Till Slips',
    navProTax: 'Tax & Funding (Pro)',
    navSecurity: 'POPIA & Security',
    moneyIn: 'Money In',
    moneyInSub: 'Total sales & customer payments received',
    moneyOut: 'Money Out',
    moneyOutSub: 'Stock, electricity, transport & business costs',
    whatYouKeep: 'What You Keep',
    whatYouKeepSub: 'Net cash left in your pocket after expenses',
    recordVoiceBtn: 'Speak Voice Note',
    recordVoiceSub: 'Say what you sold or bought in your language',
    snapTillSlipBtn: 'Snap Till Slip',
    snapTillSlipSub: 'Take a photo of a Shoprite, Makro or Boxer receipt',
    needsQuickCheckTitle: 'Needs Your Quick Check',
    needsQuickCheckSub: 'Items with under 85% AI certainty wait here for your one-tap approval before entering your books.',
    confirmPostBtn: 'Confirm & Save to Books',
    rejectBtn: 'Discard',
    postedBadge: 'Verified in Books',
    reviewBadge: 'Needs Quick Check',
    vatIncludedLabel: '15% SA VAT Reconciled',
    netVatPayableLabel: 'SARS Net VAT Position',
    tierBasicLabel: 'Basic Plan (Daily Cash Book)',
    tierProLabel: 'Pro Plan (Tax & Funding Ready)',
    proUnlockNotice: 'Switch to Pro at the top bar to unlock SARS Management Accounts, Anomaly Alerts & Funding Score.',
    popiaProtectedNotice: 'POPIA Compliant • Tenant Isolated • Zero LLM Arithmetic',
  },
  'zu-ZA': {
    appSubtitle: 'Ukuphathwa Kwemali Yebhizinisi kanye Nokulungela i-SARS',
    navDashboard: 'Isimo Semali',
    navLedger: 'Incwadi Yemali',
    navIngest: 'Izwi nama-Till Slip',
    navProTax: 'Intela Noxhaso (Pro)',
    navSecurity: 'I-POPIA Nokuphepha',
    moneyIn: 'Imali Engenayo',
    moneyInSub: 'Yonke imali yokuthengisa engenile',
    moneyOut: 'Imali Ephumayo',
    moneyOutSub: 'isitokwe, ugesi, izinto zokuhamba nezindleko',
    whatYouKeep: 'Okwakho Okuseleyo',
    whatYouKeepSub: 'Inzuzo esele esikhwameni ngemva kwezindleko',
    recordVoiceBtn: 'Qopha I-Voice Note',
    recordVoiceSub: 'Khuluma ngolimi lwakho ukuthi uthengiseni noma uthengeni',
    snapTillSlipBtn: 'Thwebula i-Till Slip',
    snapTillSlipSub: 'Thatha isithombe seresidi lase-Makro, Boxer noma Shoprite',
    needsQuickCheckTitle: 'Kudinga Ukubhekwa Nguwe',
    needsQuickCheckSub: 'Okungaphansi kwama-85% kuyalinda lapha ukuze ukuqinisekise ngokuthinta kanye.',
    confirmPostBtn: 'Qinisekisa Faka Encwadini',
    rejectBtn: 'Susa',
    postedBadge: 'Kuqinisekisiwe',
    reviewBadge: 'Bheka Kancane',
    vatIncludedLabel: '15% VAT Ibaliwe',
    netVatPayableLabel: 'Isimo se-VAT yakwa-SARS',
    tierBasicLabel: 'I-Basic (Incwadi Yansuku Zonke)',
    tierProLabel: 'I-Pro (Intela Noxhaso)',
    proUnlockNotice: 'Shintshela ku-Pro phezulu ukuze uvule izitatimende zakwa-SARS kanye ne-Funding Score.',
    popiaProtectedNotice: 'Ivikelwe yi-POPIA • Izibalo Eziqondile',
  },
  'xh-ZA': {
    appSubtitle: 'impilo Yemali Yorhwebo kunye Nokulungela i-SARS',
    navDashboard: 'Imali Ngoku',
    navLedger: 'Incwadi Yemali',
    navIngest: 'Ilizwi nama-Slip',
    navProTax: 'Irhafu Nenkxaso (Pro)',
    navSecurity: 'I-POPIA Nokhuseleko',
    moneyIn: 'Imali Engenayo',
    moneyInSub: 'Imali yonke oyifumeneyo ngokuthengisa',
    moneyOut: 'Imali Ephumayo',
    moneyOutSub: 'Impahla, umbane, izithuthi kunye neendleko',
    whatYouKeep: 'Imali Eshiyekayo',
    whatYouKeepSub: 'Imali esala epokothweni emva kweendleko',
    recordVoiceBtn: 'Thetha I-Voice Note',
    recordVoiceSub: 'Chaza into oyithengisileyo okanye oyithengileyo',
    snapTillSlipBtn: 'Fota i-Till Slip',
    snapTillSlipSub: 'Thatha ifoto yesiliphu sasevenkileni',
    needsQuickCheckTitle: 'ifuna Ukujongwa Nguwe',
    needsQuickCheckSub: 'Izinto ezingaphantsi kwe-85% zilinda apha ukuze uzivume ngokucofa kanye.',
    confirmPostBtn: 'Qinisekisa Gcina Encwadini',
    rejectBtn: 'Cima',
    postedBadge: 'Iqinisekisiwe',
    reviewBadge: 'Jonga Kufutshane',
    vatIncludedLabel: '15% VAT Ihluliwe',
    netVatPayableLabel: 'Imeko ye-VAT yakwa-SARS',
    tierBasicLabel: 'Basic (Incwadi Yemihla)',
    tierProLabel: 'Pro (Irhafu Nenkxaso)',
    proUnlockNotice: 'Tshintshela ku-Pro phezulu ukuze uvule iingxelo ze-SARS kunye ne-Funding Score.',
    popiaProtectedNotice: 'ikhuselwe yi-POPIA • Izibalo Ezichanekileyo',
  },
  'st-ZA': {
    appSubtitle: 'Bophelo ba Ditjhelete tsa Kgwebo le SARS',
    navDashboard: 'Tjhelete Hona Jwale',
    navLedger: 'Buka ya Tjhelete',
    navIngest: 'Lentswe le Di-Slip',
    navProTax: 'Lekgetho le Ditjhelete (Pro)',
    navSecurity: 'POPIA le Tshireletso',
    moneyIn: 'Tjhelete e Kenang',
    moneyInSub: 'Thekiso yohle le ditefello tsa bareki',
    moneyOut: 'Tjhelete e Tswang',
    moneyOutSub: 'Setoko, motlakase, dipalangwang le ditshenyehelo',
    whatYouKeep: 'Seo o se Bolokang',
    whatYouKeepSub: 'Tjhelete e salang kamora ditshenyehelo tsohle',
    recordVoiceBtn: 'Rekota Voice Note',
    recordVoiceSub: 'Bua ka puo ya hao seo o se rekisitseng kapa o se rekileng',
    snapTillSlipBtn: 'Nka Setshwantsho sa Slip',
    snapTillSlipSub: 'Nka foto ya till slip ya Makro, Boxer kapa Shoprite',
    needsQuickCheckTitle: 'E Hloka Netefatso ya Hao',
    needsQuickCheckSub: 'Dintho tse ka tlase ho 85% di emetse hore o di dumelle pele di kena bukeng.',
    confirmPostBtn: 'Netefatsa mme o Boloke',
    rejectBtn: 'Hlakola',
    postedBadge: 'E Netefaditswe',
    reviewBadge: 'Netefatsa',
    vatIncludedLabel: '15% VAT e Arotswe',
    netVatPayableLabel: 'Boemo ba VAT ya SARS',
    tierBasicLabel: 'Basic (Buka ya Letsatsi)',
    tierProLabel: 'Pro (Lekgetho le Funding)',
    proUnlockNotice: 'Fetolela ho Pro hodimo ho bula ditlaleho tsa SARS le Funding Score.',
    popiaProtectedNotice: 'E Tshireleditswe ka POPIA • Dipalo tse Nepahetseng',
  },
  'tn-ZA': {
    appSubtitle: 'Tsamaiso ya Madi a Kgwebo le Tekanyetso ya SARS',
    navDashboard: 'Seemo sa Madi',
    navLedger: 'Buka ya Madi',
    navIngest: 'Lentswe le Di-Slip',
    navProTax: 'Lekgetho le Thuso (Pro)',
    navSecurity: 'POPIA le Pabalesego',
    moneyIn: 'Madi a a Tsenang',
    moneyInSub: 'Thekiso yotlhe le dituelo tsa badirisi',
    moneyOut: 'Madi a a Tswang',
    moneyOutSub: 'Setoko, motlakase, dipalangwa le ditshenyegelo',
    whatYouKeep: 'Se o se Tshegetsang',
    whatYouKeepSub: 'Madi a a salang mo pateng morago ga ditshenyegelo',
    recordVoiceBtn: 'Rekota Voice Note',
    recordVoiceSub: 'Bua ka teme ya gago se o se rekisitseng kgotsa o se rekileng',
    snapTillSlipBtn: 'Tsaya Setshwantsho sa Slip',
    snapTillSlipSub: 'Tsaya senepe sa till slip ya lebenkele',
    needsQuickCheckTitle: 'E Tlhola Netefatso ya Gago',
    needsQuickCheckSub: 'Dilwana tse di kwa tlase ga 85% di emetse tumelelo ya gago.',
    confirmPostBtn: 'Netefatsa o Tsenye mo Bukeng',
    rejectBtn: 'Phimola',
    postedBadge: 'E Netefaditswe',
    reviewBadge: 'Tlhola ka Bonako',
    vatIncludedLabel: '15% VAT e Kgaogantswe',
    netVatPayableLabel: 'Seemo sa VAT ya SARS',
    tierBasicLabel: 'Basic (Buka ya Letsatsi)',
    tierProLabel: 'Pro (Lekgetho le Funding)',
    proUnlockNotice: 'Fetolela kwa Pro kwa godimo go bula dipegelo tsa SARS le Funding Score.',
    popiaProtectedNotice: 'E Sireleditswe ka POPIA • Dipalo tse di Tlhomameng',
  },
  'af-ZA': {
    appSubtitle: 'Suid-Afrikaanse KMMO Finansiële Gesondheid & SARS-Gereed Boekhou',
    navDashboard: 'Kontant Oorsig',
    navLedger: 'Geldboek & Kontrole',
    navIngest: 'Stem & Kasstrokies',
    navProTax: 'Belasting & Befondsing (Pro)',
    navSecurity: 'POPIA & Sekuriteit',
    moneyIn: 'Geld In',
    moneyInSub: 'Totale verkope en kliëntebetalings ontvang',
    moneyOut: 'Geld Uit',
    moneyOutSub: 'Voorraad, krag, vervoer en besigheidsuitgawes',
    whatYouKeep: 'Wat Jy Hou',
    whatYouKeepSub: 'Netto kontant oor in jou sak na uitgawes',
    recordVoiceBtn: 'Neem Stemnota Op',
    recordVoiceSub: 'Sê wat jy verkoop of gekoop het in jou eie taal',
    snapTillSlipBtn: 'Neem Kasstrokie Foto',
    snapTillSlipSub: 'Laai ’n foto van ’n Makro, Boxer of Shoprite strokie op',
    needsQuickCheckTitle: 'Kort Jou Vinnige Kontrole',
    needsQuickCheckSub: 'Transaksies onder 85% sekerheid wag hier vir jou een-klik goedkeuring.',
    confirmPostBtn: 'Bevestig & Stoor in Boeke',
    rejectBtn: 'Verwerp',
    postedBadge: 'Bevestig in Boeke',
    reviewBadge: 'Kort Kontrole',
    vatIncludedLabel: '15% SA BTW Bereken',
    netVatPayableLabel: 'SARS Netto BTW Posisie',
    tierBasicLabel: 'Basiese Plan (Daaglikse Kasboek)',
    tierProLabel: 'Pro Plan (Belasting & Befondsing)',
    proUnlockNotice: 'Skakel oor na Pro bo-aan om SARS Bestuurstate, Anomalieë en Befondsingtelling te ontsluit.',
    popiaProtectedNotice: 'POPIA Voldoenend • Huurder-Geïsoleer • Deterministiese Wiskunde',
  },
};
