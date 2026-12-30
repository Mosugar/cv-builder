import type { Lang } from '../cv/types';

type Block = { p: string } | { ul: string[] };

export interface PrivacyText {
  title: string;
  description: string;
  h1: string;
  updated: string;
  intro: string[];
  sections: Array<{ title: string; blocks: Block[] }>;
}

// Addresses written in the text (https://…) become links on the page. The facts about Supabase,
// Google and Vercel come from their own privacy pages, terms and documentation (December 2026).
// When the monthly deletion of unused accounts is scheduled, add the sentence given in the README.
export const PRIVACY: Record<Lang, PrivacyText> = {
  en: {
    title: 'Privacy – CV Builder',
    description: 'What CV Builder keeps, where, for how long and how to delete it: nothing leaves your browser without an account, and the account is optional.',
    h1: 'Privacy',
    updated: 'Last updated: 25 December 2026',
    intro: [
      'You can use CV Builder without an account. Then your CVs are saved only in your browser, and the site sends them nowhere.',
      'The account is optional. If you sign in with Google, the CVs you choose are saved to your account so you can find them on another device. This page explains what that means.',
    ],
    sections: [
      {
        title: 'Who is responsible',
        blocks: [{ p: 'CV Builder is run by Mohamed Sekkar. For anything about your data, write to contact@mohamedsekkar.com.' }],
      },
      {
        title: 'Without an account',
        blocks: [
          {
            ul: [
              'Your CVs, your settings and the job ads you paste are saved in your browser’s storage (localStorage), on your device only.',
              'Imported files, the PDF and the Word file are read and made on your device.',
              'The site makes no request to any other website, and we receive nothing.',
              '“Clear my data” erases a CV from this device. Clearing your browser’s data erases everything.',
            ],
          },
        ],
      },
      {
        title: 'With an account: what we keep',
        blocks: [
          {
            ul: [
              'From Google: your email address, your name, your profile picture address and your Google account number. We do not get your password or anything else from your Google account.',
              'The CVs you choose to save: everything in them, including the photo if you added one, their names and the dates they were created and changed.',
              'Your sessions: while you are signed in, Supabase keeps a record of each session with the IP address, the browser (its “user agent”) and when the session was created and last refreshed.',
              'An audit log of sign-ups, sign-ins, sign-outs and account deletion, with your email address and the time. It can also hold the IP address.',
              'Request logs kept by our providers to run the service, with IP addresses: Supabase’s logs and Vercel’s runtime logs.',
            ],
          },
          { p: 'Job ads pasted in “Compare with a job ad” are never sent: they stay on your device, even with an account. Your interface settings (language, theme) stay on your device too.' },
          {
            p: 'There is no analytics, no advertising and no tracking. There is no page for viewing CVs, and we do not look at them. Through the site, each account can only read its own CVs. As the person who runs the site, Mohamed Sekkar can technically access the database, to maintain it.',
          },
        ],
      },
      {
        title: 'Why',
        blocks: [
          { p: 'Only to let you sign in and find your CVs on your devices, because you asked for it by creating an account. Your data is never sold, shared for advertising or used for anything else.' },
        ],
      },
      {
        title: 'Where, and with which companies',
        blocks: [
          {
            ul: [
              'Accounts and CVs: Supabase, in its Paris data centre (European Union, AWS eu-west-3). The company behind it is Supabase Pte. Ltd., based in Singapore, and Supabase says its services are provided mainly from the United States. Its privacy policy: https://supabase.com/privacy',
              'Sign-in: Google, when you choose “Sign in with Google”. Google LLC is a US company; for people in the European Economic Area and Switzerland, Google Ireland Limited is responsible. Its privacy policy: https://policies.google.com/privacy',
              'The site itself: Vercel Inc., a US company, which hosts the pages. Its privacy policy: https://vercel.com/legal/privacy-policy',
            ],
          },
          { p: 'Because these companies work from outside the European Union, your data may be reached from outside it, under their own policies.' },
        ],
      },
      {
        title: 'How long',
        blocks: [
          {
            ul: [
              'A CV stays in your account until you delete it, or until your account is deleted.',
              'Your account stays until you delete it.',
              'A session record stays until you sign out on that device, or until your account is deleted.',
              'The audit log entries stay until your account is deleted, and are deleted with it.',
              'Supabase’s request logs are kept for 1 day, and Vercel’s runtime logs for 1 hour.',
              'There are no automatic backups of the database: a deleted CV or account cannot be brought back.',
            ],
          },
        ],
      },
      {
        title: 'How to delete your data',
        blocks: [
          {
            ul: [
              'One CV: in “My CVs”, open “My account” and delete it from your account.',
              'Everything: in “My account”, choose “Delete my account”. Your account, every CV in it, your sessions and your audit log entries are deleted at once.',
              'Before that, “Download everything” gives you a ZIP file with each CV, in a format CV Builder can open again.',
              'You can also write to contact@mohamedsekkar.com and we will delete it for you.',
            ],
          },
          { p: 'Deleting your account does not erase the CVs on your devices. Remove them with “Clear my data”, or by clearing your browser’s data.' },
        ],
      },
      {
        title: 'Your rights',
        blocks: [
          { p: 'You can ask to see, correct, export or delete your data, and object to its use, by writing to contact@mohamedsekkar.com. You can also complain to the CNIL, the French data protection authority: https://www.cnil.fr' },
        ],
      },
      {
        title: 'Cookies and storage',
        blocks: [
          { p: 'The site sets no cookies. It uses your browser’s storage for your CVs and settings, and, when you are signed in, to keep you signed in. This is needed for the site to work, so there is nothing to accept.' },
        ],
      },
    ],
  },
  fr: {
    title: 'Confidentialité – CV Builder',
    description: 'Ce que CV Builder conserve, où, combien de temps et comment le supprimer : rien ne quitte votre navigateur sans compte, et le compte est facultatif.',
    h1: 'Confidentialité',
    updated: 'Dernière mise à jour : 25 décembre 2026',
    intro: [
      'Vous pouvez utiliser CV Builder sans compte. Vos CV sont alors enregistrés uniquement dans votre navigateur, et le site ne les envoie nulle part.',
      'Le compte est facultatif. Si vous vous connectez avec Google, les CV que vous choisissez sont enregistrés dans votre compte, pour les retrouver sur un autre appareil. Cette page explique ce que cela implique.',
    ],
    sections: [
      {
        title: 'Qui est responsable',
        blocks: [{ p: 'CV Builder est géré par Mohamed Sekkar. Pour toute question sur vos données, écrivez à contact@mohamedsekkar.com.' }],
      },
      {
        title: 'Sans compte',
        blocks: [
          {
            ul: [
              'Vos CV, vos réglages et les offres que vous collez sont enregistrés dans le stockage de votre navigateur (localStorage), sur votre appareil uniquement.',
              'Les fichiers importés, le PDF et le fichier Word sont lus et créés sur votre appareil.',
              'Le site n’envoie aucune requête vers un autre site, et nous ne recevons rien.',
              '« Effacer mes données » efface un CV de cet appareil. Effacer les données de votre navigateur efface tout.',
            ],
          },
        ],
      },
      {
        title: 'Avec un compte : ce que nous conservons',
        blocks: [
          {
            ul: [
              'De Google : votre adresse e-mail, votre nom, l’adresse de votre photo de profil et votre numéro de compte Google. Nous ne recevons ni votre mot de passe ni rien d’autre de votre compte Google.',
              'Les CV que vous choisissez d’enregistrer : tout leur contenu, y compris la photo si vous en avez ajouté une, leurs noms et leurs dates de création et de modification.',
              'Vos sessions : tant que vous êtes connecté, Supabase garde une trace de chaque session, avec l’adresse IP, le navigateur (son « user agent ») et les dates de création et de dernier renouvellement.',
              'Un journal d’audit des inscriptions, connexions, déconnexions et suppressions de compte, avec votre adresse e-mail et l’heure. Il peut aussi contenir l’adresse IP.',
              'Des journaux de requêtes tenus par nos prestataires pour faire fonctionner le service, avec les adresses IP : ceux de Supabase et les journaux d’exécution de Vercel.',
            ],
          },
          { p: 'Les offres collées dans « Comparer avec une offre » ne sont jamais envoyées : elles restent sur votre appareil, même avec un compte. Vos réglages d’interface (langue, thème) restent aussi sur votre appareil.' },
          {
            p: 'Il n’y a ni statistiques, ni publicité, ni pistage. Il n’existe aucune page pour consulter les CV, et nous ne les regardons pas. Sur le site, chaque compte ne peut lire que ses propres CV. En tant que responsable du site, Mohamed Sekkar peut techniquement accéder à la base de données, pour en assurer la maintenance.',
          },
        ],
      },
      {
        title: 'Pourquoi',
        blocks: [
          { p: 'Uniquement pour vous permettre de vous connecter et de retrouver vos CV sur vos appareils, parce que vous l’avez demandé en créant un compte. Vos données ne sont jamais vendues, partagées pour de la publicité ni utilisées pour autre chose.' },
        ],
      },
      {
        title: 'Où, et avec quelles entreprises',
        blocks: [
          {
            ul: [
              'Comptes et CV : Supabase, dans son centre de données de Paris (Union européenne, AWS eu-west-3). L’entreprise derrière ce service est Supabase Pte. Ltd., basée à Singapour, et Supabase indique que ses services sont fournis principalement depuis les États-Unis. Sa politique de confidentialité : https://supabase.com/privacy',
              'Connexion : Google, quand vous choisissez « Se connecter avec Google ». Google LLC est une entreprise américaine ; pour les personnes de l’Espace économique européen et de Suisse, c’est Google Ireland Limited qui est responsable. Sa politique de confidentialité : https://policies.google.com/privacy',
              'Le site lui-même : Vercel Inc., une entreprise américaine, qui héberge les pages. Sa politique de confidentialité : https://vercel.com/legal/privacy-policy',
            ],
          },
          { p: 'Ces entreprises travaillant depuis l’extérieur de l’Union européenne, vos données peuvent y être consultées, selon leurs propres politiques.' },
        ],
      },
      {
        title: 'Combien de temps',
        blocks: [
          {
            ul: [
              'Un CV reste dans votre compte jusqu’à ce que vous le supprimiez, ou jusqu’à la suppression de votre compte.',
              'Votre compte reste actif jusqu’à ce que vous le supprimiez.',
              'La trace d’une session reste jusqu’à votre déconnexion sur cet appareil, ou jusqu’à la suppression de votre compte.',
              'Les entrées du journal d’audit restent jusqu’à la suppression de votre compte, et sont supprimées avec lui.',
              'Les journaux de requêtes de Supabase sont conservés 1 jour, et les journaux d’exécution de Vercel 1 heure.',
              'La base de données n’a pas de sauvegarde automatique : un CV ou un compte supprimé ne peut pas être récupéré.',
            ],
          },
        ],
      },
      {
        title: 'Comment supprimer vos données',
        blocks: [
          {
            ul: [
              'Un CV : dans « Mes CV », ouvrez « Mon compte » et supprimez-le de votre compte.',
              'Tout : dans « Mon compte », choisissez « Supprimer mon compte ». Votre compte, tous ses CV, vos sessions et vos entrées du journal d’audit sont supprimés immédiatement.',
              'Avant cela, « Tout télécharger » vous donne un fichier ZIP avec chaque CV, dans un format que CV Builder sait rouvrir.',
              'Vous pouvez aussi écrire à contact@mohamedsekkar.com et nous le supprimerons pour vous.',
            ],
          },
          { p: 'Supprimer votre compte n’efface pas les CV présents sur vos appareils. Retirez-les avec « Effacer mes données », ou en effaçant les données de votre navigateur.' },
        ],
      },
      {
        title: 'Vos droits',
        blocks: [
          { p: 'Vous pouvez demander à consulter, corriger, exporter ou supprimer vos données, et vous opposer à leur utilisation, en écrivant à contact@mohamedsekkar.com. Vous pouvez aussi saisir la CNIL, l’autorité française de protection des données : https://www.cnil.fr' },
        ],
      },
      {
        title: 'Cookies et stockage',
        blocks: [
          { p: 'Le site ne dépose aucun cookie. Il utilise le stockage de votre navigateur pour vos CV et vos réglages et, quand vous êtes connecté, pour garder votre session. C’est nécessaire au fonctionnement du site : il n’y a rien à accepter.' },
        ],
      },
    ],
  },
};
