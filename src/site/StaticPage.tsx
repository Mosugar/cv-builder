import { guideById } from './guides';
import { Chooser, GuidePage, NotFound } from './pages';
import type { Route } from './routes';

/** The pages that need no script: the language choice, the guides and the missing page. */
export function StaticPage({ route }: { route: Route }) {
  if (route.kind === 'chooser') return <Chooser />;
  if (route.kind === 'guide') return <GuidePage guide={guideById(route.guide)!} />;
  return <NotFound />;
}
