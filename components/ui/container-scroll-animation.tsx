'use client';

import React, { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'motion/react';

export const ContainerScroll = ({
  titleComponent,
  children,
}: {
  titleComponent: string | React.ReactNode;
  children: React.ReactNode;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start end', 'end start'],
  });
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => {
      window.removeEventListener('resize', checkMobile);
    };
  }, []);

  const scaleRange = isMobile ? [0.88, 0.98] : [1.03, 0.98];
  const rotate = useTransform(scrollYProgress, [0, 0.45, 1], [16, 0, -3]);
  const scale = useTransform(scrollYProgress, [0, 0.45, 1], [scaleRange[0], scaleRange[1], scaleRange[1]]);
  const translate = useTransform(scrollYProgress, [0, 0.5, 1], [24, -10, -28]);

  return (
    <div
      className="min-h-[680px] md:min-h-[820px] flex items-center justify-center relative px-5 md:px-12 py-20 overflow-hidden"
      ref={containerRef}
    >
      <div className="w-full relative" style={{ perspective: '1100px' }}>
        <Header translate={translate} titleComponent={titleComponent} />
        <Card rotate={rotate} translate={translate} scale={scale}>
          {children}
        </Card>
      </div>
    </div>
  );
};

export const Header = ({
  translate,
  titleComponent,
}: {
  translate: MotionValue<number>;
  titleComponent: string | React.ReactNode;
}) => {
  return (
    <motion.div style={{ translateY: translate }} className="max-w-4xl mx-auto text-center">
      {titleComponent}
    </motion.div>
  );
};

export const Card = ({
  rotate,
  scale,
  children,
}: {
  rotate: MotionValue<number>;
  scale: MotionValue<number>;
  translate: MotionValue<number>;
  children: React.ReactNode;
}) => {
  return (
    <motion.div
      style={{
        rotateX: rotate,
        scale,
        transformOrigin: 'center bottom',
        boxShadow:
          '0 0 #0000004d, 0 12px 30px rgba(11,29,58,0.22), 0 40px 60px rgba(11,29,58,0.16)',
      }}
      className="max-w-6xl mt-8 mx-auto h-[460px] md:h-[520px] w-full border-[4px] border-[#293d63] p-2.5 md:p-3.5 bg-[#0e1f3d] rounded-[26px]"
    >
      <div className="h-full w-full overflow-hidden rounded-[18px] bg-white">{children}</div>
    </motion.div>
  );
};
