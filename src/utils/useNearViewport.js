import {useEffect, useRef, useState} from 'react';

// 默认在首次进入后保留交互状态。图片列表可持续观察，离开时取消下载。
export default function useNearViewport({once = true} = {}) {
  const ref = useRef(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setReady(true);
      return;
    }
    const observer = new IntersectionObserver(entries => {
      const near = entries[entries.length - 1].isIntersecting;
      setReady(near);
      if (near && once) observer.disconnect();
    }, {rootMargin: '300px'});
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [once]);
  return /** @type {const} */ ([ref, ready]);
}
