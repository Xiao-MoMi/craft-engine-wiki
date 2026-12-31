import React from 'react';
import styles from './stateIcons.module.css';

const slash = 'M6 2' + 'h1v1'.repeat(19) + 'h1';

export default function OfflineIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 32 24" fill="#c5dbed" shapeRendering="crispEdges" aria-hidden="true">
      <g className={styles.crown}>
        <path fill="#6c89a8" d="M7 7H19V5H21V7H23V8H24V21H7Z" />
        <path d="M7 19V7H9V5H11V3H18V4H20V6H22V19Z" />
        <path fill="#eaf5ff" d="M7 10V7H9V5H11V3H18V4H12V6H10V8H9V10Z" />
        <path fill="#9fbcd6" d="M19 6H22V13H21V8H19ZM7 17H22V19H7Z" />
      </g>
      <g className={styles.left}>
        <path fill="#6c89a8" d="M4 17H9V21H6V20H5V19H4Z" />
        <path d="M2 12H4V10H6V9H8V19H4V17H2Z" />
        <path fill="#eaf5ff" d="M2 15V12H4V10H6V9H8V11H5V13H3V15Z" />
        <path fill="#9fbcd6" d="M2 15H4V17H2ZM4 17H8V19H4Z" />
      </g>
      <g className={styles.right}>
        <path fill="#6c89a8" d="M21 10H27V11H28V12H29V14H30V19H28V21H21Z" />
        <path d="M20 12H22V9H26V11H28V17H26V19H20Z" />
        <path fill="#eaf5ff" d="M20 12V11H22V9H26V10H23V12Z" />
        <path fill="#9fbcd6" d="M26 13H28V17H26ZM20 17H26V19H20Z" />
      </g>
      <g className={styles.slash} fill="none" strokeWidth="2" strokeLinecap="square">
        <path d={slash} stroke="#b74234" transform="translate(0 1)" />
        <path d={slash} stroke="#f36b4d" />
      </g>
    </svg>
  );
}
