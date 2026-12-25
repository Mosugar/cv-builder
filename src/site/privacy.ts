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

// "[TO FILL]" marks what only the person running the site can say. Fill it in before accounts go live.
export const PRIVACY: Record<Lang, PrivacyText> = {
  en: {
    title: 'Privacy – CV Builder',
    description: 'What CV Builder keeps, where, for how long and how to delete it: nothing leaves your browser without an account, and the account is optional.',
    h1: 'Privacy',
    updated: 'Last updated: [TO FILL: date]',
    intro: [
      'You can use CV Builder without an account. Then your CVs are saved only in your browser, and the site sends them nowhere.',
      'The account is optional. If you sign in with Google, the CVs you choose are saved to your account so you can find them on another device. This page explains what that means.',
    ],
    sections: [
      {
        title: 'Who is responsible',
        blocks: [
          { p: 'CV Builder is run by Mohamed Sekkar, [TO FILL: legal name or company, and postal address].' },
          { p: 'Contact for anything about your data: [TO FILL: email address].' },
        ],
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
              'Technical records kept by our providers to run the service, such as the time of sign-ins and the IP address of requests.',
            ],
          },
          { p: 'Job ads pasted in “Compare with a job ad” are never sent: they stay on your device, even with an account. Your interface settings (language, theme) stay on your device too.' },
          { p: 'There is no analytics, no advertising and no tracking. Nobody reads your CVs: there is no page for us to look at them, and each account can only read its own CVs.' },
        ],
      },
      {
        title: 'Why',
        blocks: [
          { p: 'Only to let you sign in and find your CVs on your devices, because you asked for it by creating an account. Your data is never sold, shared for advertising or used for anything else.' },
        ],
      },
      {
        title: 'Where',
        blocks: [
          {
            ul: [
              'Accounts and CVs: Supabase, in its Paris data centre (European Union, AWS eu-west-3).',
              'Sign-in: Google, under Google’s own privacy policy, when you choose “Sign in with Google”.',
              'The site itself: Vercel, which hosts the pages. [TO FILL: what Vercel logs about requests and for how long, from your Vercel plan.]',
            ],
          },
        ],
      },
      {
        title: 'How long',
        blocks: [
          {
            ul: [
              'A CV stays in your account until you delete it, or until your account is deleted.',
              'Your account stays until you delete it. An account not used for 24 months is deleted with all its CVs. [TO FILL: remove this sentence until the monthly deletion is scheduled.] No warning email is sent first, because the site sends no email.',
              'Technical records: [TO FILL: how long Supabase keeps sign-in and request logs on your plan].',
              'Backups: [TO FILL: how long Supabase keeps database backups on your plan]. A deleted CV can remain in a backup until that backup expires.',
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
              'Everything: in “My account”, choose “Delete my account”. Your account and every CV in it are deleted from our servers at once.',
              'Before that, “Download everything” gives you a ZIP file with each CV, in a format CV Builder can open again.',
              'You can also write to [TO FILL: email address] and we will delete it for you.',
            ],
          },
          { p: 'Deleting your account does not erase the CVs on your devices. Remove them with “Clear my data”, or by clearing your browser’s data.' },
        ],
      },
      {
        title: 'Your rights',
        blocks: [
          { p: 'You can ask to see, correct, export or delete your data, and object to its use, by writing to [TO FILL: email address]. You can also complain to a data protection authority: [TO FILL: for example the CNIL in France or the CNDP in Morocco].' },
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
    updated: 'Dernière mise à jour : [À COMPLÉTER : date]',
    intro: [
      'Vous pouvez utiliser CV Builder sans compte. Vos CV sont alors enregistrés uniquement dans votre navigateur, et le site ne les envoie nulle part.',
      'Le compte est facultatif. Si vous vous connectez avec Google, les CV que vous choisissez sont enregistrés dans votre compte, pour les retrouver sur un autre appareil. Cette page explique ce que cela implique.',
    ],
    sections: [
      {
        title: 'Qui est responsable',
        blocks: [
          { p: 'CV Builder est géré par Mohamed Sekkar, [À COMPLÉTER : nom légal ou société, et adresse postale].' },
          { p: 'Contact pour toute question sur vos données : [À COMPLÉTER : adresse e-mail].' },
        ],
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
              'Des journaux techniques tenus par nos prestataires pour faire fonctionner le service, comme l’heure des connexions et l’adresse IP des requêtes.',
            ],
          },
          { p: 'Les offres collées dans « Comparer avec une offre » ne sont jamais envoyées : elles restent sur votre appareil, même avec un compte. Vos réglages d’interface (langue, thème) restent aussi sur votre appareil.' },
          { p: 'Il n’y a ni statistiques, ni publicité, ni pistage. Personne ne lit vos CV : il n’existe aucune page pour les consulter, et chaque compte ne peut lire que ses propres CV.' },
        ],
      },
      {
        title: 'Pourquoi',
        blocks: [
          { p: 'Uniquement pour vous permettre de vous connecter et de retrouver vos CV sur vos appareils, parce que vous l’avez demandé en créant un compte. Vos données ne sont jamais vendues, partagées pour de la publicité ni utilisées pour autre chose.' },
        ],
      },
      {
        title: 'Où',
        blocks: [
          {
            ul: [
              'Comptes et CV : Supabase, dans son centre de données de Paris (Union européenne, AWS eu-west-3).',
              'Connexion : Google, selon sa propre politique de confidentialité, quand vous choisissez « Se connecter avec Google ».',
              'Le site lui-même : Vercel, qui héberge les pages. [À COMPLÉTER : ce que Vercel enregistre sur les requêtes et pendant combien de temps, selon votre offre Vercel.]',
            ],
          },
        ],
      },
      {
        title: 'Combien de temps',
        blocks: [
          {
            ul: [
              'Un CV reste dans votre compte jusqu’à ce que vous le supprimiez, ou jusqu’à la suppression de votre compte.',
              'Votre compte reste actif jusqu’à ce que vous le supprimiez. Un compte inutilisé pendant 24 mois est supprimé avec tous ses CV. [À COMPLÉTER : retirer cette phrase tant que la suppression mensuelle n’est pas programmée.] Aucun e-mail de rappel n’est envoyé avant, car le site n’envoie pas d’e-mails.',
              'Journaux techniques : [À COMPLÉTER : durée de conservation des journaux de connexion et de requêtes chez Supabase selon votre offre].',
              'Sauvegardes : [À COMPLÉTER : durée de conservation des sauvegardes de la base chez Supabase selon votre offre]. Un CV supprimé peut rester dans une sauvegarde jusqu’à son expiration.',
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
              'Tout : dans « Mon compte », choisissez « Supprimer mon compte ». Votre compte et tous ses CV sont supprimés de nos serveurs immédiatement.',
              'Avant cela, « Tout télécharger » vous donne un fichier ZIP avec chaque CV, dans un format que CV Builder sait rouvrir.',
              'Vous pouvez aussi écrire à [À COMPLÉTER : adresse e-mail] et nous le supprimerons pour vous.',
            ],
          },
          { p: 'Supprimer votre compte n’efface pas les CV présents sur vos appareils. Retirez-les avec « Effacer mes données », ou en effaçant les données de votre navigateur.' },
        ],
      },
      {
        title: 'Vos droits',
        blocks: [
          { p: 'Vous pouvez demander à consulter, corriger, exporter ou supprimer vos données, et vous opposer à leur utilisation, en écrivant à [À COMPLÉTER : adresse e-mail]. Vous pouvez aussi saisir une autorité de protection des données : [À COMPLÉTER : par exemple la CNIL en France ou la CNDP au Maroc].' },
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
