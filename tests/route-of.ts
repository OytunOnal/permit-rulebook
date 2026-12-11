import {
  evaluate, routeStatements,
  type Dataset, type Profile, type Route, type RouteResult, type RouteStatement,
} from "permit-rulebook-data";

/** The route a dataset holds under an id. Throws where it holds none, so a
 * case never reads a property of nothing. */
export function findRoute(dataset: Dataset, id: string): Route {
  const route = dataset.countries.flatMap((c) => c.routes).find((r) => r.id === id);
  if (!route) throw new Error(`precondition: the dataset holds a route ${id}`);
  return route;
}

/** The statement a route holds under an id, as the dataset writes it. Throws
 * where the route holds none. */
export function findStatement(dataset: Dataset, route: string, id: string): RouteStatement {
  const statement = routeStatements(findRoute(dataset, route)).find((s) => s.id === id);
  if (!statement) throw new Error(`precondition: the route ${route} holds a statement ${id}`);
  return statement;
}

/** The result the evaluation of these answers gives the route with this id.
 * Throws where the evaluation gives it none. */
export function findResult(dataset: Dataset, answers: Profile, id: string): RouteResult {
  const result = evaluate(dataset, answers).find((r) => r.route.id === id);
  if (!result) throw new Error(`precondition: the evaluation gives a result for ${id}`);
  return result;
}
