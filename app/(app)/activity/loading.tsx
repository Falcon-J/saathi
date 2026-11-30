import s from "../app.module.css"

// Activity's Loading state from activity-v1: skeleton rows while the first read runs.
export default function Loading() {
  return (
    <>
      <header className={s.tb}><h1>Activity</h1></header>
      <div className={s.wrap} role="status" aria-label="Loading">
        <ul className={`${s.rows} ${s.sk}`} aria-hidden="true">
          {["52%", "44%", "58%", "40%", "48%", "36%"].map(w => <li key={w}><i style={{ width: 22 }} /><i style={{ width: w }} /></li>)}
        </ul>
      </div>
    </>
  )
}
