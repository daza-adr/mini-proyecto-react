import { useCallback, useEffect, useState } from 'react';

const autoAdvanceInterval = 5000;

export default function useCarousel(items) {
  const itemCount = items.length;
  const [storedIndex, setStoredIndex] = useState(0);
  const [previousIndex, setPreviousIndex] = useState(null);
  const [direction, setDirection] = useState(1);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const activeIndex = itemCount > 0 ? storedIndex % itemCount : 0;

  useEffect(() => {
    setStoredIndex(0);
    setPreviousIndex(null);
    setIsTransitioning(false);
  }, [items]);

  const showItem = useCallback((index, slideDirection) => {
    if (itemCount < 2) return;

    const nextIndex = ((index % itemCount) + itemCount) % itemCount;
    if (nextIndex === activeIndex) return;

    setPreviousIndex(activeIndex);
    setDirection(slideDirection);
    setStoredIndex(nextIndex);
    setIsTransitioning(true);
  }, [activeIndex, itemCount]);

  useEffect(() => {
    if (itemCount < 2) return undefined;

    const intervalId = window.setInterval(() => {
      showItem(activeIndex + 1, 1);
    }, autoAdvanceInterval);

    return () => window.clearInterval(intervalId);
  }, [activeIndex, itemCount, showItem]);

  const handleTransitionEnd = useCallback(() => {
    setIsTransitioning(false);
  }, []);

  return {
    activeIndex,
    previousIndex,
    direction,
    isTransitioning,
    showItem,
    handleTransitionEnd,
  };
}
