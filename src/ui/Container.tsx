import React from 'react';

interface ContainerProps {
  maxWidth?: '2xl' | '3xl' | 'full';
  className?: string;
  children: React.ReactNode;
}

export const Container: React.FC<ContainerProps> = ({
  maxWidth = '3xl',
  className = '',
  children,
}) => {
  const maxW = {
    '2xl': 'max-w-[1600px]',
    '3xl': 'max-w-[1720px]',
    'full': 'max-w-full',
  };

  return (
    <div className={`${maxW[maxWidth]} mx-auto w-full p-3 sm:p-5 lg:p-6 pb-40 md:pb-32 lg:pb-8 ${className}`}>
      {children}
    </div>
  );
};
