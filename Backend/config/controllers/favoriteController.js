const supabase = require('../supabase');

const isValidExperienceId = (id) => typeof id === 'string'
  && /^[a-z0-9][a-z0-9-]{0,99}$/i.test(id);

const getFavorites = async (req, res) =>{
  try{
    const { data, error } = await supabase
      .from('user_saved_experiences')
      .select('experience_id')
      .eq('user_id', req.authUserId)
      .order('created_at', { ascending: true });

    if(error){
      throw error;
    }

    return res.status(200).json({
      success: true,
      favorites: data.map(({ experience_id }) => experience_id)
    });
  }
  catch(error){
    console.error("Get Favorites Error ",error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

const addFavorite = async (req, res) =>{
  const { experienceId } = req.params;
  if(!isValidExperienceId(experienceId)){
    return res.status(400).json({
      success: false,
      message: "A valid experience ID is required"
    });
  }

  try{
    const { error } = await supabase
      .from('user_saved_experiences')
      .upsert({
        user_id: req.authUserId,
        experience_id: experienceId,
      }, {
        onConflict: 'user_id,experience_id',
        ignoreDuplicates: true
      });

    if(error){
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Experience saved",
      experience_id: experienceId
    });
  }
  catch(error){
    console.error("Add Favorite Error ",error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

const removeFavorite = async (req, res) =>{
  const { experienceId } = req.params;
  if(!isValidExperienceId(experienceId)){
    return res.status(400).json({
      success: false,
      message: "A valid experience ID is required"
    });
  }

  try{
    const { error } = await supabase
      .from('user_saved_experiences')
      .delete()
      .eq('user_id', req.authUserId)
      .eq('experience_id', experienceId);

    if(error){
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Experience removed from saved items",
      experience_id: experienceId
    });
  }
  catch(error){
    console.error("Remove Favorite Error ",error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

module.exports = { getFavorites, addFavorite, removeFavorite };
