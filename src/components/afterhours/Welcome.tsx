import {Logo} from "../ah2/Shell"
import styles from './Welcome.module.css'

export default function Welcome() {
  return (
    <section className={styles.screen} data-entry="welcome">
      <div className={styles.brand}><Logo white/></div>
      <div className={styles.content}>
        <h1>NSUT after<br />the last class.</h1>
        <p className={styles.tagline}>Dates, plans &amp; campus buzz.</p>
        <a className={styles.login} href="/access">Log in with college email</a>
        <p className={styles.legal}>For approved NSUT students only. Registration is closed.</p>
      </div>
    </section>
  )
}
