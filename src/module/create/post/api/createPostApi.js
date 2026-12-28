import axiosInstance from '../../../../api/axiosInstance';

/**
 * POST /api/users/posts (protected)
 */
export async function createPostApi({
  image,
  caption,
  location,
  category = 'Lifestyle',
  allowComments = true,
}) {
  if (!image?.trim()) {
    throw new Error('Please choose a photo before sharing.');
  }

  const { data } = await axiosInstance.post('/users/posts', {
    image,
    caption: caption?.trim() || '',
    location: location?.trim() || '',
    category,
    allowComments,
  });

  return data;
}
