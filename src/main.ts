import './style.css';
import { mountApp } from './app';
import { registerServiceWorker } from './sw-register';

const root = document.getElementById('app');
if (!root) {
  throw new Error('マウント先 #app が見つかりません');
}
mountApp(root);

// 新しい版が届いても、あそんでいる途中では知らせない。画面を閉じた（隠した）ときに入れ替える
registerServiceWorker(() => {
  const reload = () => {
    if (document.hidden) location.reload();
  };
  document.addEventListener('visibilitychange', reload);
  reload();
});
