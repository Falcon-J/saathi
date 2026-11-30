import s from "../app.module.css"

// Settings' Loading state from settings-v1.
export default function Loading() {
  return (
    <>
      <header className={s.tb}><h1>Settings</h1></header>
      <div className={s.wrap} role="status" aria-label="Loading">
        <ul className={`${s.rows} ${s.sk}`} aria-hidden="true">
          {["40%", "34%", "46%", "38%"].map(w => <li key={w}><i style={{ width: 28 }} /><i style={{ width: w }} /></li>)}
        </ul>
      </div>
    </>
  )
}
