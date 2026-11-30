"use client"
import s from "../app.module.css"

export default function SettingsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <header className={s.tb}><h1>Settings</h1></header>
      <div className={s.wrap}>
        <div className={s.clear} role="alert">
          <div><h2>Couldn&apos;t load settings</h2><p>Nothing has changed. Check your connection and try again.</p></div>
          <button className={`${s.btn} ${s["btn-line"]}`} type="button" onClick={retry}>Try again</button>
        </div>
      </div>
    </>
  )
}
