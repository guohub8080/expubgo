/**
 * MDX 行内代码组件
 * 支持深色模式适配
 */

import useGlobalSettings from '../../../../store/useGlobalSettings';
import React from 'react';

interface CodeProps extends React.HTMLProps<HTMLElement> {
  children?: React.ReactNode;
}

const Code: React.FC<CodeProps> = ({ children, ...props }) => {
  const { articleLineHeight } = useGlobalSettings();
  return (
    <code
      className="bg-pink-100 dark:bg-pink-950 dark:text-pink-300 mx-0.5 text-pink-600 px-1.5 rounded-sm !text-sm"
      style={{
        fontFamily: 'var(--guohub-code-font-family) !important',
        // 像文字一样参与行内排版：随 justify 折行、不产生独立收缩盒
        //（inline-block 会让整块成为 justify 的最小单元，换行后原行被撑散）
        display: 'inline',
        lineHeight: `${articleLineHeight}px !important`,
        // 长 token（URL/无空格命令）任意字符可断，行内盒子不溢出
        overflowWrap: 'anywhere',
      }}
      {...props}
    >
      {children}
    </code>
  );
};

export default Code;
