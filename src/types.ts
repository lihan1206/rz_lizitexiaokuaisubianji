export type ParticleShape = '圆形' | '方形' | '三角形' | '星形';
export type EmissionShape = '点' | '圆环' | '顶部' | '底部' | '边界';

export interface ParticleConfig {
  id: string;
  名称: string;
  说明: string;
  粒子数量: number;
  发射速率: number;
  初速度: number;
  速度波动: number;
  粒子大小: number;
  大小波动: number;
  生命周期: number;
  生命周期波动: number;
  重力: number;
  阻力: number;
  角度扩散: number;
  旋转速度: number;
  颜色A: string;
  颜色B: string;
  透明度: number;
  形状: ParticleShape;
  发射区域: EmissionShape;
  发射半径: number;
  自动播放: boolean;
  背景色: string;
}

export interface SavedConfig extends ParticleConfig {
  savedAt: string;
}
