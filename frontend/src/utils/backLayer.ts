// Phone: system windows get the Back button themselves, and the sliding window listens to it (BottomSheet).
export const useBackLayer = (_onBack: () => void, _active = true) => {};
export const hasBackLayer = () => false;
