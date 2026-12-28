// 从 3D 盔甲工具的 Minecraft 26.2 模板提取，坐标已换算到 Blockbench 的显示空间
export type Vec3 = readonly [number, number, number];

export interface DisplayTransform {
  scale: Vec3;
  offset: Vec3;
}

export interface Bone {
  name: string;
  sourcePath?: string;
  origin: Vec3;
  rotation?: Vec3;
  cubeOrigin?: Vec3;
  cubes?: readonly (readonly [from: Vec3, to: Vec3])[];
  children?: readonly Bone[];
}

export interface Rig {
  transform?: DisplayTransform;
  bones: readonly Bone[];
}

const HUMANOID: Rig = {
  bones: [
    { name: 'body', origin: [0, 24, 0], cubes: [[[-5, 11, -3], [5, 25, 3]]] },
    {
      name: 'head', origin: [0, 24, 0],
      cubes: [[[-5, 23, -5], [5, 33, 5]]],
      children: [
        { name: 'hat', origin: [0, 24, 0], cubes: [[[-5.5, 22.5, -5.5], [5.5, 33.5, 5.5]]] },
      ],
    },
    { name: 'waist', sourcePath: 'body', origin: [0, 24, 0], cubes: [[[-4.5, 11.5, -2.5], [4.5, 24.5, 2.5]]] },
    { name: 'right_arm', origin: [5, 22, 0], cubes: [[[3, 11, -3], [9, 25, 3]]] },
    { name: 'left_arm', origin: [-5, 22, 0], cubes: [[[-9, 11, -3], [-3, 25, 3]]] },
    { name: 'right_leg', origin: [1.9, 12, 0], cubes: [[[-0.5, -0.4, -2.4], [4.3, 12.4, 2.4]]] },
    { name: 'left_leg', origin: [-1.9, 12, 0], cubes: [[[-4.3, -0.4, -2.4], [0.5, 12.4, 2.4]]] },
    { name: 'right_foot', sourcePath: 'right_leg', origin: [1.9, 12, 0], cubes: [[[-1, -0.9, -2.9], [4.8, 12.9, 2.9]]] },
    { name: 'left_foot', sourcePath: 'left_leg', origin: [-1.9, 12, 0], cubes: [[[-4.8, -0.9, -2.9], [1, 12.9, 2.9]]] },
  ],
};

const HUMANOID_BABY: Rig = {
  bones: [
    { name: 'body', origin: [0, 6, 0], cubes: [[[-2.9, 3.5, -1.8], [2.9, 9.5, 1.8]]] },
    {
      name: 'head', origin: [0, 9, 0],
      cubes: [[[-4.4, 7.5, -4.8], [4.4, 16.5, 3.8]]],
      children: [
        { name: 'hat', origin: [0, 9, 0] },
      ],
    },
    { name: 'waist', origin: [0, 5, 0], cubes: [[[-2.7, 4, -1.69], [2.8, 6.4, 1.61]]] },
    { name: 'right_arm', origin: [3.5, 8.5, 0], cubes: [[[2.6, 3, -1.83], [4.4, 9, 1.77]]] },
    { name: 'left_arm', origin: [-3.5, 8.5, 0], cubes: [[[-4.4, 3, -1.83], [-2.6, 9, 1.77]]] },
    {
      name: 'right_leg', origin: [1.5, 4, 0.5],
      cubes: [[[-0.3, 0, -1.7], [2.3, 4.4, 1.7]]],
      children: [
        { name: 'left_foot', origin: [1.5, 4, 0.5] },
      ],
    },
    {
      name: 'left_leg', origin: [-1.5, 4, 0.5],
      cubes: [[[-2.3, 0, -1.7], [0.3, 4.4, 1.7]]],
      children: [
        { name: 'right_foot', origin: [-1.5, 4, 0.5] },
      ],
    },
    { name: 'right_foot', sourcePath: 'left_leg-right_foot', origin: [-1.5, 4, 0.5], cubes: [[[-2.4, -0.4, -1.8], [0.4, 1.6, 1.8]]] },
    { name: 'left_foot', sourcePath: 'right_leg-left_foot', origin: [1.5, 4, 0.5], cubes: [[[-0.4, -0.4, -1.8], [2.4, 1.6, 1.8]]] },
  ],
};

const WINGS: Rig = {
  bones: [
    { name: 'right_wing', origin: [5, 24, 0], rotation: [-15, 0, 15], cubes: [[[-6, 3, -1], [6, 25, 3]]] },
    { name: 'left_wing', origin: [-5, 24, 0], rotation: [-15, 0, -15], cubes: [[[-6, 3, -1], [6, 25, 3]]] },
  ],
};

const WOLF: Rig = {
  bones: [
    { name: 'body', origin: [0, 10, 2], rotation: [-90, 0, 0], cubes: [[[-3.2, 2.8, -1.2], [3.2, 12.2, 5.2]]] },
    {
      name: 'head', origin: [1, 10.5, -7],
      children: [
        {
          name: 'real_head', origin: [1, 10.5, -7],
          cubes: [
            [[-3.2, 7.3, -9.2], [3.2, 13.7, -4.8]],
            [[0.8, 13.3, -7.2], [3.2, 15.7, -5.8]],
            [[-3.2, 13.3, -7.2], [-0.8, 15.7, -5.8]],
            [[-1.7, 7.301, -12.2], [1.7, 10.701, -7.8]],
          ],
        },
      ],
    },
    { name: 'upper_body', origin: [1, 10, -3], rotation: [-90, 0, 0], cubes: [[[-4.2, 6.8, -6.2], [4.2, 13.2, 1.2]]] },
    {
      name: 'tail', origin: [1, 12, 8], rotation: [-36, 0, 0],
      children: [
        { name: 'real_tail', origin: [1, 12, 8], cubes: [[[-1.2, 3.8, 6.8], [1.2, 12.2, 9.2]]] },
      ],
    },
    { name: 'right_front_leg', origin: [2.5, 8, -4], cubes: [[[0.3, -0.2, -5.2], [2.7, 8.2, -2.8]]] },
    { name: 'left_front_leg', origin: [-0.5, 8, -4], cubes: [[[-2.7, -0.2, -5.2], [-0.3, 8.2, -2.8]]] },
    { name: 'right_hind_leg', origin: [2.5, 8, 7], cubes: [[[0.3, -0.2, 5.8], [2.7, 8.2, 8.2]]] },
    { name: 'left_hind_leg', origin: [-0.5, 8, 7], cubes: [[[-2.7, -0.2, 5.8], [-0.3, 8.2, 8.2]]] },
  ],
};

const HORSE: Rig = {
  transform: { scale: [1.1, 1.1, 1.1], offset: [0, 0.001601, 0] },
  bones: [
    { name: 'body', origin: [0, 14.301601, 5.5], cubes: [[[-5.555, 12.046601, -13.255], [5.555, 23.156601, 11.055]]] },
    {
      name: 'head', sourcePath: 'head_parts', origin: [0, 22.001601, -13.2], rotation: [-30, 0, 0],
      cubes: [[[-2.145, 15.401601, -15.4], [2.255, 28.601601, -7.7]]],
      children: [
        {
          name: 'head', origin: [0, 22.001601, -13.2],
          cubes: [[[-3.41, 28.491601, -15.51], [3.41, 34.211601, -7.59]]],
          children: [
            { name: 'left_ear', origin: [0, 22.001601, -13.2], cubes: [[[-2.8039, 33.002701, -8.7989], [-0.6061, 36.300501, -7.7011]]] },
            { name: 'right_ear', origin: [0, 22.001601, -13.2], cubes: [[[0.6061, 33.002701, -8.7989], [2.8039, 36.300501, -7.7011]]] },
          ],
        },
        { name: 'mane', origin: [0, 22.001601, -13.2], cubes: [[[-1.21, 16.391601, -7.799], [1.21, 34.211601, -5.379]]] },
        { name: 'upper_mouth', origin: [0, 22.001601, -13.2], cubes: [[[-2.31, 28.491601, -21.01], [2.31, 34.211601, -15.29]]] },
      ],
    },
    {
      name: 'tail', sourcePath: 'body-tail', origin: [0, 19.801601, 7.7], rotation: [-30, 0, 0],
      cubes: [[[-1.76, 4.291601, 7.59], [1.76, 19.911601, 12.21]]],
    },
    { name: 'right_front_leg', origin: [4.4, 11.001601, -11], cubes: [[[0.99, -0.097399, -13.2], [5.61, 12.222601, -8.58]]] },
    { name: 'left_front_leg', origin: [-4.4, 11.001601, -11], cubes: [[[-5.61, -0.097399, -13.2], [-0.99, 12.222601, -8.58]]] },
    { name: 'right_hind_leg', origin: [4.4, 11.001601, 7.7], cubes: [[[0.99, -0.097399, 6.49], [5.61, 12.222601, 11.11]]] },
    { name: 'left_hind_leg', origin: [-4.4, 11.001601, 7.7], cubes: [[[-5.61, -0.097399, 6.49], [-0.99, 12.222601, 11.11]]] },
  ],
};

const LLAMA: Rig = {
  bones: [
    { name: 'body', origin: [0, 19, 2], rotation: [-90, 0, 0], cubes: [[[-6.5, 10.5, -5.5], [6.5, 29.5, 5.5]]] },
    {
      name: 'head', origin: [0, 17, -6],
      cubes: [
        [[-2.5, 26.5, -16.5], [2.5, 31.5, -6.5]],
        [[-4.5, 14.5, -12.5], [4.5, 33.5, -5.5]],
        [[0.5, 32.5, -10.5], [4.5, 36.5, -7.5]],
        [[-4.5, 32.5, -10.5], [-0.5, 36.5, -7.5]],
      ],
    },
    { name: 'right_front_leg', origin: [3.5, 14, -5], cubes: [[[1, -0.5, -7.5], [6, 14.5, -2.5]]] },
    { name: 'left_front_leg', origin: [-3.5, 14, -5], cubes: [[[-6, -0.5, -7.5], [-1, 14.5, -2.5]]] },
    { name: 'right_hind_leg', origin: [3.5, 14, 6], cubes: [[[1, -0.5, 3.5], [6, 14.5, 8.5]]] },
    { name: 'left_hind_leg', origin: [-3.5, 14, 6], cubes: [[[-6, -0.5, 3.5], [-1, 14.5, 8.5]]] },
    { name: 'right_chest', origin: [8.5, 21, 3], rotation: [0, -90, 0], cubes: [[[3, 12.5, 2.5], [12, 21.5, 6.5]]] },
    { name: 'left_chest', origin: [-5.5, 21, 3], rotation: [0, -90, 0], cubes: [[[-11, 12.5, 2.5], [-2, 21.5, 6.5]]] },
  ],
};

const PIG_SADDLE: Rig = {
  bones: [
    { name: 'body', origin: [0, 13, 2], rotation: [-90, 0, 0], cubes: [[[-5.5, 6.5, -5.5], [5.5, 23.5, 3.5]]] },
    {
      name: 'head', origin: [0, 12, -6],
      cubes: [
        [[-4.5, 7.5, -14.5], [4.5, 16.5, -5.5]],
        [[-2.5, 8.5, -15.5], [2.5, 12.5, -13.5]],
      ],
    },
    { name: 'right_front_leg', origin: [3, 6, -5], cubes: [[[0.5, -0.5, -7.5], [5.5, 6.5, -2.5]]] },
    { name: 'left_front_leg', origin: [-3, 6, -5], cubes: [[[-5.5, -0.5, -7.5], [-0.5, 6.5, -2.5]]] },
    { name: 'right_hind_leg', origin: [3, 6, 7], cubes: [[[0.5, -0.5, 4.5], [5.5, 6.5, 9.5]]] },
    { name: 'left_hind_leg', origin: [-3, 6, 7], cubes: [[[-5.5, -0.5, 4.5], [-0.5, 6.5, 9.5]]] },
  ],
};

const STRIDER_SADDLE: Rig = {
  bones: [
    {
      name: 'body', origin: [0, 23, 0],
      cubes: [[[-8, 15, -8], [8, 29, 8]]],
      children: [
        { name: 'left_bottom_bristle', origin: [-8, 20, -8], rotation: [0, 0, 70], cubes: [[[-20, 20, -8], [-8, 20, 8]]] },
        { name: 'left_middle_bristle', origin: [-8, 25, -8], rotation: [0, 0, 65], cubes: [[[-20, 25, -8], [-8, 25, 8]]] },
        { name: 'left_top_bristle', origin: [-8, 29, -8], rotation: [0, 0, 50], cubes: [[[-20, 29, -8], [-8, 29, 8]]] },
        { name: 'right_bottom_bristle', origin: [8, 19, -8], rotation: [0, 0, -70], cubes: [[[8, 19, -8], [20, 19, 8]]] },
        { name: 'right_middle_bristle', origin: [8, 24, -8], rotation: [0, 0, -65], cubes: [[[8, 24, -8], [20, 24, 8]]] },
        { name: 'right_top_bristle', origin: [8, 28, -8], rotation: [0, 0, -50], cubes: [[[8, 28, -8], [20, 28, 8]]] },
      ],
    },
    { name: 'right_leg', origin: [4, 16, 0], cubes: [[[2, 0, -2], [6, 16, 2]]] },
    { name: 'left_leg', origin: [-4, 16, 0], cubes: [[[-6, 0, -2], [-2, 16, 2]]] },
  ],
};

const CAMEL_SADDLE: Rig = {
  bones: [
    {
      name: 'body', origin: [0, 20, 9.5],
      cubes: [[[-7.5, 20, -14], [7.5, 32, 13]]],
      children: [
        { name: 'hump', origin: [0, 32, -0.5], cubes: [[[-4.5, 32, -6], [4.5, 37, 5]]] },
        {
          name: 'saddle', origin: [0, 20, 9.5],
          cubes: [
            [[-4.55, 31.95, -6.05], [4.55, 37.05, 5.05]],
            [[-3.55, 36.95, -6.05], [3.55, 40.05, 5.05]],
            [[-7.55, 19.95, -14.05], [7.55, 32.05, 13.05]],
          ],
        },
      ],
    },
    {
      name: 'head', sourcePath: 'body-head', origin: [0, 23, -10],
      cubes: [
        [[-3.5, 22, -25], [3.5, 30, -6]],
        [[-3.5, 30, -25], [3.5, 44, -18]],
        [[-2.5, 39, -31], [2.5, 44, -25]],
      ],
      children: [
        {
          name: 'bridle', origin: [0, 23, -10],
          cubes: [
            [[-3.55, 21.95, -25.05], [3.55, 30.05, -5.95]],
            [[-3.55, 29.95, -25.05], [3.55, 44.05, -17.95]],
            [[-2.55, 38.95, -31.05], [2.55, 44.05, -24.95]],
            [[-3.5, 40, -28], [-2.5, 42, -26]],
            [[2.5, 40, -28], [3.5, 42, -26]],
          ],
        },
      ],
    },
    { name: 'tail', sourcePath: 'body-tail', origin: [0, 29, 13], cubes: [[[-1.5, 15, 13], [1.5, 29, 13]]] },
    { name: 'right_front_leg', origin: [4.9, 23, -10.5], cubes: [[[2.4, 0, -13], [7.4, 21, -8]]] },
    { name: 'left_front_leg', origin: [-4.9, 23, -10.5], cubes: [[[-7.4, 0, -13], [-2.4, 21, -8]]] },
    { name: 'right_hind_leg', origin: [4.9, 23, 9.5], cubes: [[[2.4, 0, 7], [7.4, 21, 12]]] },
    { name: 'left_hind_leg', origin: [-4.9, 23, 9.5], cubes: [[[-7.4, 0, 7], [-2.4, 21, 12]]] },
    { name: 'right_ear', sourcePath: 'body-head-right_ear', origin: [2.5, 44, -19.5], cubes: [[[2, 42.5, -20.5], [5, 43.5, -18.5]]] },
    { name: 'left_ear', sourcePath: 'body-head-left_ear', origin: [-2.5, 44, -19.5], cubes: [[[-5, 42.5, -20.5], [-2, 43.5, -18.5]]] },
    {
      name: 'reins', sourcePath: 'body-head-reins', origin: [0, 23, -10],
      cubes: [
        [[-3.51, 34, -27], [-3.51, 41, -12]],
        [[-3.5, 34, -12], [3.5, 41, -12]],
        [[3.51, 34, -27], [3.51, 41, -12]],
      ],
    },
  ],
};

const HORSE_SADDLE: Rig = {
  transform: { scale: [1.1, 1.1, 1.1], offset: [0, 0.001601, 0] },
  bones: [
    {
      name: 'body', origin: [0, 14.301601, 5.5],
      cubes: [[[-5.555, 12.046601, -13.255], [5.555, 23.156601, 11.055]]],
      children: [
        { name: 'saddle', origin: [0, 14.301601, 5.5], cubes: [[[-6.05, 12.651601, -4.95], [6.05, 23.651601, 6.05]]] },
      ],
    },
    {
      name: 'head', sourcePath: 'head_parts', origin: [0, 22.001601, -13.2], rotation: [-30, 0, 0],
      cubes: [[[-2.145, 15.401601, -15.4], [2.255, 28.601601, -7.7]]],
      children: [
        {
          name: 'head', origin: [0, 22.001601, -13.2],
          cubes: [[[-3.3, 28.601601, -15.4], [3.3, 34.101601, -7.7]]],
          children: [
            { name: 'left_ear', origin: [0, 22.001601, -13.2], cubes: [[[-2.8039, 33.002701, -8.7989], [-0.6061, 36.300501, -7.7011]]] },
            { name: 'right_ear', origin: [0, 22.001601, -13.2], cubes: [[[0.6061, 33.002701, -8.7989], [2.8039, 36.300501, -7.7011]]] },
          ],
        },
        { name: 'head_saddle', origin: [0, 22.001601, -13.2], cubes: [[[-3.542, 28.359601, -15.532], [3.542, 34.343601, -8.448]]] },
        { name: 'left_saddle_mouth', origin: [0, 22.001601, -13.2], cubes: [[[-3.3, 29.701601, -19.8], [-2.2, 31.901601, -17.6]]] },
        { name: 'mane', origin: [0, 22.001601, -13.2], cubes: [[[-1.1, 16.501601, -7.689], [1.1, 34.101601, -5.489]]] },
        { name: 'mouth_saddle_wrap', origin: [0, 22.001601, -13.2], cubes: [[[-2.42, 28.381601, -17.82], [2.42, 34.321601, -15.18]]] },
        { name: 'right_saddle_mouth', origin: [0, 22.001601, -13.2], cubes: [[[2.2, 29.701601, -19.8], [3.3, 31.901601, -17.6]]] },
        { name: 'upper_mouth', origin: [0, 22.001601, -13.2], cubes: [[[-2.2, 28.601601, -20.9], [2.2, 34.101601, -15.4]]] },
      ],
    },
    {
      name: 'tail', sourcePath: 'body-tail', origin: [0, 19.801601, 7.7], rotation: [-30, 0, 0],
      cubes: [[[-1.65, 4.401601, 7.7], [1.65, 19.801601, 12.1]]],
    },
    { name: 'right_front_leg', origin: [4.4, 11.001601, -11], cubes: [[[1.1, 0.012601, -13.09], [5.5, 12.112601, -8.69]]] },
    { name: 'left_front_leg', origin: [-4.4, 11.001601, -11], cubes: [[[-5.5, 0.012601, -13.09], [-1.1, 12.112601, -8.69]]] },
    { name: 'right_hind_leg', origin: [4.4, 11.001601, 7.7], cubes: [[[1.1, 0.012601, 6.6], [5.5, 12.112601, 11]]] },
    { name: 'left_hind_leg', origin: [-4.4, 11.001601, 7.7], cubes: [[[-5.5, 0.012601, 6.6], [-1.1, 12.112601, 11]]] },
    {
      name: 'left_saddle_line', sourcePath: 'head_parts-left_saddle_line', origin: [0, 22.001601, -13.2],
      cubes: [[[-3.41, 25.301601, -22], [-3.41, 28.601601, -4.4]]],
    },
    {
      name: 'right_saddle_line', sourcePath: 'head_parts-right_saddle_line', origin: [0, 22.001601, -13.2],
      cubes: [[[3.41, 25.301601, -22], [3.41, 28.601601, -4.4]]],
    },
  ],
};

const DONKEY_SADDLE: Rig = {
  transform: { scale: [0.87, 0.87, 0.87], offset: [0, -0.00208, 0] },
  bones: [
    {
      name: 'body', origin: [0, 11.30792, 4.35],
      cubes: [[[-4.3935, 9.52442, -10.4835], [4.3935, 18.31142, 8.7435]]],
      children: [
        { name: 'saddle', origin: [0, 11.30792, 4.35], cubes: [[[-4.785, 10.00292, -3.915], [4.785, 18.70292, 4.785]]] },
      ],
    },
    {
      name: 'head', sourcePath: 'head_parts', origin: [0, 17.39792, -10.44], rotation: [-30, 0, 0],
      cubes: [[[-1.6965, 12.17792, -12.18], [1.7835, 22.61792, -6.09]]],
      children: [
        {
          name: 'head', origin: [0, 17.39792, -10.44],
          cubes: [[[-2.61, 22.61792, -12.18], [2.61, 26.96792, -6.09]]],
          children: [
            {
              name: 'left_ear', origin: [-1.0875, 26.09792, -6.96], rotation: [-15, 0, 15], cubeOrigin: [-1.0875, 26.09792, -6.959999999999999],
              cubes: [[[-1.9575, 26.09792, -6.96], [-0.2175, 32.18792, -6.09]]],
            },
            {
              name: 'right_ear', origin: [1.0875, 26.09792, -6.96], rotation: [-15, 0, -15], cubeOrigin: [1.0875, 26.09792, -6.959999999999999],
              cubes: [[[0.2175, 26.09792, -6.96], [1.9575, 32.18792, -6.09]]],
            },
          ],
        },
        { name: 'head_saddle', origin: [0, 17.39792, -10.44], cubes: [[[-2.8014, 22.42652, -12.2844], [2.8014, 27.15932, -6.6816]]] },
        { name: 'left_saddle_mouth', origin: [0, 17.39792, -10.44], cubes: [[[-2.61, 23.48792, -15.66], [-1.74, 25.22792, -13.92]]] },
        { name: 'mane', origin: [0, 17.39792, -10.44], cubes: [[[-0.87, 13.04792, -6.0813], [0.87, 26.96792, -4.3413]]] },
        { name: 'mouth_saddle_wrap', origin: [0, 17.39792, -10.44], cubes: [[[-1.914, 22.44392, -14.094], [1.914, 27.14192, -12.006]]] },
        { name: 'right_saddle_mouth', origin: [0, 17.39792, -10.44], cubes: [[[1.74, 23.48792, -15.66], [2.61, 25.22792, -13.92]]] },
        { name: 'upper_mouth', origin: [0, 17.39792, -10.44], cubes: [[[-1.74, 22.61792, -16.53], [1.74, 26.96792, -12.18]]] },
      ],
    },
    {
      name: 'tail', sourcePath: 'body-tail', origin: [0, 15.65792, 6.09], rotation: [-30, 0, 0],
      cubes: [[[-1.305, 3.47792, 6.09], [1.305, 15.65792, 9.57]]],
    },
    { name: 'right_front_leg', origin: [3.48, 8.69792, -8.7], cubes: [[[0.87, 0.00662, -10.353], [4.35, 9.57662, -6.873]]] },
    { name: 'left_front_leg', origin: [-3.48, 8.69792, -8.7], cubes: [[[-4.35, 0.00662, -10.353], [-0.87, 9.57662, -6.873]]] },
    { name: 'right_hind_leg', origin: [3.48, 8.69792, 6.09], cubes: [[[0.87, 0.00662, 5.22], [4.35, 9.57662, 8.7]]] },
    { name: 'left_hind_leg', origin: [-3.48, 8.69792, 6.09], cubes: [[[-4.35, 0.00662, 5.22], [-0.87, 9.57662, 8.7]]] },
    {
      name: 'left_saddle_line', sourcePath: 'head_parts-left_saddle_line', origin: [0, 17.39792, -10.44],
      cubes: [[[-2.697, 20.00792, -17.4], [-2.697, 22.61792, -3.48]]],
    },
    {
      name: 'right_saddle_line', sourcePath: 'head_parts-right_saddle_line', origin: [0, 17.39792, -10.44],
      cubes: [[[2.697, 20.00792, -17.4], [2.697, 22.61792, -3.48]]],
    },
  ],
};

const MULE_SADDLE: Rig = {
  transform: { scale: [0.92, 0.92, 0.92], offset: [0, -0.00128, 0] },
  bones: [
    {
      name: 'body', origin: [0, 11.95872, 4.6],
      cubes: [[[-4.646, 10.07272, -11.086], [4.646, 19.36472, 9.246]]],
      children: [
        { name: 'saddle', origin: [0, 11.95872, 4.6], cubes: [[[-5.06, 10.57872, -4.14], [5.06, 19.77872, 5.06]]] },
      ],
    },
    {
      name: 'head', sourcePath: 'head_parts', origin: [0, 18.39872, -11.04], rotation: [-30, 0, 0],
      cubes: [[[-1.794, 12.87872, -12.88], [1.886, 23.91872, -6.44]]],
      children: [
        {
          name: 'head', origin: [0, 18.39872, -11.04],
          cubes: [[[-2.76, 23.91872, -12.88], [2.76, 28.51872, -6.44]]],
          children: [
            {
              name: 'left_ear', origin: [-1.15, 27.59872, -7.36], rotation: [-15, 0, 15], cubeOrigin: [-1.15, 27.59872, -7.359999999999999],
              cubes: [[[-2.07, 27.59872, -7.36], [-0.23, 34.03872, -6.44]]],
            },
            {
              name: 'right_ear', origin: [1.15, 27.59872, -7.36], rotation: [-15, 0, -15], cubeOrigin: [1.15, 27.59872, -7.359999999999999],
              cubes: [[[0.23, 27.59872, -7.36], [2.07, 34.03872, -6.44]]],
            },
          ],
        },
        { name: 'head_saddle', origin: [0, 18.39872, -11.04], cubes: [[[-2.9624, 23.71632, -12.9904], [2.9624, 28.72112, -7.0656]]] },
        { name: 'left_saddle_mouth', origin: [0, 18.39872, -11.04], cubes: [[[-2.76, 24.83872, -16.56], [-1.84, 26.67872, -14.72]]] },
        { name: 'mane', origin: [0, 18.39872, -11.04], cubes: [[[-0.92, 13.79872, -6.4308], [0.92, 28.51872, -4.5908]]] },
        { name: 'mouth_saddle_wrap', origin: [0, 18.39872, -11.04], cubes: [[[-2.024, 23.73472, -14.904], [2.024, 28.70272, -12.696]]] },
        { name: 'right_saddle_mouth', origin: [0, 18.39872, -11.04], cubes: [[[1.84, 24.83872, -16.56], [2.76, 26.67872, -14.72]]] },
        { name: 'upper_mouth', origin: [0, 18.39872, -11.04], cubes: [[[-1.84, 23.91872, -17.48], [1.84, 28.51872, -12.88]]] },
      ],
    },
    {
      name: 'tail', sourcePath: 'body-tail', origin: [0, 16.55872, 6.44], rotation: [-30, 0, 0],
      cubes: [[[-1.38, 3.67872, 6.44], [1.38, 16.55872, 10.12]]],
    },
    { name: 'right_front_leg', origin: [3.68, 9.19872, -9.2], cubes: [[[0.92, 0.00792, -10.948], [4.6, 10.12792, -7.268]]] },
    { name: 'left_front_leg', origin: [-3.68, 9.19872, -9.2], cubes: [[[-4.6, 0.00792, -10.948], [-0.92, 10.12792, -7.268]]] },
    { name: 'right_hind_leg', origin: [3.68, 9.19872, 6.44], cubes: [[[0.92, 0.00792, 5.52], [4.6, 10.12792, 9.2]]] },
    { name: 'left_hind_leg', origin: [-3.68, 9.19872, 6.44], cubes: [[[-4.6, 0.00792, 5.52], [-0.92, 10.12792, 9.2]]] },
    {
      name: 'left_saddle_line', sourcePath: 'head_parts-left_saddle_line', origin: [0, 18.39872, -11.04],
      cubes: [[[-2.852, 21.15872, -18.4], [-2.852, 23.91872, -3.68]]],
    },
    {
      name: 'right_saddle_line', sourcePath: 'head_parts-right_saddle_line', origin: [0, 18.39872, -11.04],
      cubes: [[[2.852, 21.15872, -18.4], [2.852, 23.91872, -3.68]]],
    },
  ],
};

const UNDEAD_HORSE_SADDLE: Rig = {
  bones: [
    {
      name: 'body', origin: [0, 13, 5],
      cubes: [[[-5.05, 10.95, -12.05], [5.05, 21.05, 10.05]]],
      children: [
        { name: 'saddle', origin: [0, 13, 5], cubes: [[[-5.5, 11.5, -4.5], [5.5, 21.5, 5.5]]] },
      ],
    },
    {
      name: 'head', sourcePath: 'head_parts', origin: [0, 20, -12], rotation: [-30, 0, 0],
      cubes: [[[-1.95, 14, -14], [2.05, 26, -7]]],
      children: [
        {
          name: 'head', origin: [0, 20, -12],
          cubes: [[[-3, 26, -14], [3, 31, -7]]],
          children: [
            { name: 'left_ear', origin: [0, 20, -12], cubes: [[[-2.549, 30.001, -7.999], [-0.551, 32.999, -7.001]]] },
            { name: 'right_ear', origin: [0, 20, -12], cubes: [[[0.551, 30.001, -7.999], [2.549, 32.999, -7.001]]] },
          ],
        },
        { name: 'head_saddle', origin: [0, 20, -12], cubes: [[[-3.22, 25.78, -14.12], [3.22, 31.22, -7.68]]] },
        { name: 'left_saddle_mouth', origin: [0, 20, -12], cubes: [[[-3, 27, -18], [-2, 29, -16]]] },
        { name: 'mane', origin: [0, 20, -12], cubes: [[[-1, 15, -6.99], [1, 31, -4.99]]] },
        { name: 'mouth_saddle_wrap', origin: [0, 20, -12], cubes: [[[-2.2, 25.8, -16.2], [2.2, 31.2, -13.8]]] },
        { name: 'right_saddle_mouth', origin: [0, 20, -12], cubes: [[[2, 27, -18], [3, 29, -16]]] },
        { name: 'upper_mouth', origin: [0, 20, -12], cubes: [[[-2, 26, -19], [2, 31, -14]]] },
      ],
    },
    { name: 'tail', sourcePath: 'body-tail', origin: [0, 18, 7], rotation: [-30, 0, 0], cubes: [[[-1.5, 4, 7], [1.5, 18, 11]]] },
    { name: 'right_front_leg', origin: [4, 10, -10], cubes: [[[1, 0.01, -11.9], [5, 11.01, -7.9]]] },
    { name: 'left_front_leg', origin: [-4, 10, -10], cubes: [[[-5, 0.01, -11.9], [-1, 11.01, -7.9]]] },
    { name: 'right_hind_leg', origin: [4, 10, 7], cubes: [[[1, 0.01, 6], [5, 11.01, 10]]] },
    { name: 'left_hind_leg', origin: [-4, 10, 7], cubes: [[[-5, 0.01, 6], [-1, 11.01, 10]]] },
    {
      name: 'left_saddle_line', sourcePath: 'head_parts-left_saddle_line', origin: [0, 20, -12],
      cubes: [[[-3.1, 23, -20], [-3.1, 26, -4]]],
    },
    {
      name: 'right_saddle_line', sourcePath: 'head_parts-right_saddle_line', origin: [0, 20, -12],
      cubes: [[[3.1, 23, -20], [3.1, 26, -4]]],
    },
  ],
};

const HAPPY_GHAST: Rig = {
  transform: { scale: [4, 4, 4], offset: [0, 0.048004, 0] },
  bones: [
    { name: 'body', sourcePath: 'harness', origin: [0, 0.048004, 0], cubes: [[[-32, 0.048004, -32], [32, 64.048004, 32]]] },
    { name: 'goggles', origin: [0, 40.048004, -22], cubes: [[[-32.6, 29.448004, -32.6], [32.6, 50.648004, -11.4]]] },
  ],
};

const NAUTILUS: Rig = {
  bones: [
    {
      name: 'body', sourcePath: 'root-body', origin: [0, 3.5, 6.3],
      cubes: [
        [[-5, 0.01, 3.3], [5, 8.01, 17.3]],
        [[-5, 0.01, 13.3], [5, 8.01, 13.3]],
      ],
    },
    {
      name: 'lower_mouth', sourcePath: 'root-body-lower_mouth', origin: [0, 2.01, 13.3],
      cubes: [[[-4.999, -0.009, 13.301], [4.999, 3.989, 17.299]]],
    },
    {
      name: 'upper_mouth', sourcePath: 'root-body-upper_mouth', origin: [0, 6.01, 13.3],
      cubes: [[[-4.999, 4.011, 13.301], [4.999, 8.009, 17.299]]],
    },
    { name: 'inner_mouth', sourcePath: 'root-body-inner_mouth', origin: [0, 4.01, 13.8], cubes: [[[-3, 2.01, 13.3], [3, 6.01, 17.3]]] },
    {
      name: 'shell', sourcePath: 'root-shell', origin: [0, 8, -1],
      cubes: [
        [[-7.01, 7.99, -8.01], [7.01, 18.01, 8.01]],
        [[-7.01, -0.01, -8.01], [7.01, 8.01, 12.01]],
        [[-7, 0, 5], [7, 8, 5]],
      ],
    },
  ],
};

const NAUTILUS_SADDLE: Rig = {
  bones: [
    {
      name: 'body', sourcePath: 'root-body', origin: [0, 3.5, 6.3],
      cubes: [
        [[-5, 0.01, 3.3], [5, 8.01, 17.3]],
        [[-5, 0.01, 13.3], [5, 8.01, 13.3]],
      ],
    },
    {
      name: 'lower_mouth', sourcePath: 'root-body-lower_mouth', origin: [0, 2.01, 13.3],
      cubes: [[[-4.999, -0.009, 13.301], [4.999, 3.989, 17.299]]],
    },
    {
      name: 'upper_mouth', sourcePath: 'root-body-upper_mouth', origin: [0, 6.01, 13.3],
      cubes: [[[-4.999, 4.011, 13.301], [4.999, 8.009, 17.299]]],
    },
    { name: 'inner_mouth', sourcePath: 'root-body-inner_mouth', origin: [0, 4.01, 13.8], cubes: [[[-3, 2.01, 13.3], [3, 6.01, 17.3]]] },
    { name: 'shell', sourcePath: 'root-shell', origin: [0, 8, -1], cubes: [[[-7.2, 7.8, -8.2], [7.2, 18.2, 8.2]]] },
  ],
};

export const RIGS = {
  humanoid: HUMANOID,
  humanoid_baby: HUMANOID_BABY,
  wings: WINGS,
  wolf: WOLF,
  horse: HORSE,
  llama: LLAMA,
  pig_saddle: PIG_SADDLE,
  strider_saddle: STRIDER_SADDLE,
  camel_saddle: CAMEL_SADDLE,
  camel_husk_saddle: CAMEL_SADDLE,
  horse_saddle: HORSE_SADDLE,
  donkey_saddle: DONKEY_SADDLE,
  mule_saddle: MULE_SADDLE,
  skeleton_horse_saddle: UNDEAD_HORSE_SADDLE,
  zombie_horse_saddle: UNDEAD_HORSE_SADDLE,
  happy_ghast: HAPPY_GHAST,
  nautilus: NAUTILUS,
  nautilus_saddle: NAUTILUS_SADDLE,
} as const;
