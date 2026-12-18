import css from './Verdict.module.css'

const RULES = ['Fewest No Travel miles', 'Then fewest Severe miles', 'Then fewest High miles', 'Then lowest average risk', 'Then shortest drive']

/** Before the first trip: what to do, and how the routes will be ranked. */
export function PlanView() {
  return (
    <>
      <span className="fa-label">Plan a trip</span>
      <h2 className={css.headline}>Where’s the load headed?</h2>
      <p className={css.body}>
        Set the load, the two ends and the departure in the sentence above, then plan the trip. The weather is checked
        along up to three truck routes, at the hour the truck reaches each checkpoint.
      </p>
      <p className={css.body}>The sentence starts with a sample trip, Denver to Salt Lake City.</p>
      <section className={css.rules} aria-label="How routes are ranked">
        <span className="fa-label">How routes are ranked</span>
        <ol>
          {RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ol>
      </section>
    </>
  )
}
