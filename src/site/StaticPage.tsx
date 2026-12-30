import { guideById } from './guides';
import { Chooser, GuidePage, NotFound, PrivacyPage } from './pages';
import type { Route } from './routes';

/** The pages that need no script: the language choice, the guides, privacy and the missing page. */
export function StaticPage({ route }: { route: Route }) {
  if (route.kind === 'chooser') return <Chooser />;
  if (route.kind === 'guide') return <GuidePage guide={guideById(route.guide)!} />;
  if (route.kind === 'privacy') return <PrivacyPage lang={route.lang} />;
  return <NotFound />;
}
