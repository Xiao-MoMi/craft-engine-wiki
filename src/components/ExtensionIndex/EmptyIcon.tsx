import React from 'react';
import styles from './stateIcons.module.css';

export default function EmptyIcon() {
  return (
    <svg className={styles.icon} viewBox="0 0 32 24" shapeRendering="crispEdges" aria-hidden="true">
      <g className={styles.chest}>
        <g className={styles.lid}>
          <path fill="#6c89a8" d="M5 10V4H6V2H8V1H24V2H26V4H27V10Z" />
          <path fill="#c5dbed" d="M5 9V4H6V2H8V1H24V2H25V4H26V9Z" />
          <path fill="#eaf5ff" d="M5 8V4H6V2H8V1H24V2H9V3H7V5H6V8Z" />
          <path fill="#5c7898" d="M8 9V4H24V9Z" />
          <path fill="#9fbcd6" d="M9 9V5H23V9Z" />
          <path fill="#799aba" d="M9 6H23V7H9Z" />
          <path fill="#b56c34" d="M14 1H18V4H14Z" />
          <path fill="#ffbf60" d="M14 1H18V3H14Z" />
          <path fill="#ffe4a3" d="M14 1H17V2H14Z" />
        </g>
        <path fill="#6c89a8" d="M5 9H27V11H28V13H29V21H27V23H5V22H3V13H4V11H5Z" />
        <path fill="#c5dbed" d="M5 9H27V11H28V13H29V15H3V13H4V11H5Z" />
        <path fill="#3e526e" d="M7 10H25V12H26V14H6V12H7Z" />
        <path fill="#526b88" d="M8 12H24V14H8Z" />
        <path fill="#eaf5ff" d="M3 14H28V15H3ZM5 9H26V10H6V12H5V14H3V13H4V11H5Z" />
        <path fill="#9fbcd6" d="M3 15H27V21H3Z" />
        <path fill="#c5dbed" d="M3 15H26V20H3Z" />
        <path fill="#9fbcd6" d="M6 15H8V20H6ZM22 15H24V20H22Z" />
        <path fill="#6c89a8" d="M13 15H19V19H18V20H14V19H13Z" />
        <path fill="#ffbf60" d="M14 14H18V19H14Z" />
        <path fill="#ffe4a3" d="M14 14H18V15H14Z" />
        <path fill="#b56c34" d="M15 16H17V18H15Z" />
      </g>
    </svg>
  );
}
