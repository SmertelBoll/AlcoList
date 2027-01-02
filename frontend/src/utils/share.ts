import { Share } from "react-native";

// The phone's own "share" window. Returns whether the text was only copied, which the screen has to say.
export const shareText = async (text: string) => {
  await Share.share({ message: text });
  return false;
};
