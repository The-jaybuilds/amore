const supabase = require('../supabase');

const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

function isValidDate(value){
  if(typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)){
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function validateItinerary(body){
  if(!body || typeof body !== 'object' || Array.isArray(body)){
    return { error: "An itinerary object is required" };
  }

  const allowedFields = ['title', 'city', 'date', 'time', 'budget', 'people', 'items', 'occasion', 'mood'];
  if(Object.keys(body).some((field) => !allowedFields.includes(field))){
    return { error: "The itinerary contains unsupported fields" };
  }

  if(typeof body.title !== 'string' || !body.title.trim() || body.title.length > 200){
    return { error: "title must be a non-empty string of at most 200 characters" };
  }
  if(typeof body.city !== 'string' || !body.city.trim() || body.city.length > 120){
    return { error: "city must be a non-empty string of at most 120 characters" };
  }
  if(!isValidDate(body.date)){
    return { error: "date must be a valid YYYY-MM-DD date" };
  }
  if(typeof body.time !== 'string' || !timePattern.test(body.time)){
    return { error: "time must use the HH:mm format" };
  }
  if(typeof body.budget !== 'number' || !Number.isFinite(body.budget) || body.budget < 0){
    return { error: "budget must be a non-negative number" };
  }
  if(!Number.isInteger(body.people) || body.people < 1 || body.people > 20){
    return { error: "people must be a whole number between 1 and 20" };
  }
  if(!Array.isArray(body.items) || body.items.length > 20){
    return { error: "items must be an array containing no more than 20 entries" };
  }

  const items = [];
  for(const item of body.items){
    if(!item || typeof item !== 'object' || Array.isArray(item)
      || typeof item.title !== 'string' || !item.title.trim() || item.title.length > 200
      || typeof item.type !== 'string' || !item.type.trim() || item.type.length > 120
      || typeof item.time !== 'string' || !timePattern.test(item.time)
      || typeof item.cost !== 'number' || !Number.isFinite(item.cost) || item.cost < 0
      || typeof item.image !== 'string' || item.image.length > 2048
      || (item.description !== undefined
        && (typeof item.description !== 'string' || item.description.length > 280))){
      return { error: "Each item needs a title, type, valid time, non-negative cost, and image string" };
    }

    const validatedItem = {
      title: item.title.trim(),
      type: item.type.trim(),
      time: item.time,
      cost: item.cost,
      image: item.image,
    };
    if(item.description !== undefined){
      validatedItem.description = item.description.trim();
    }
    items.push(validatedItem);
  }

  const itinerary = {
    title: body.title.trim(),
    city: body.city.trim(),
    date: body.date,
    time: body.time,
    budget: body.budget,
    people: body.people,
    items,
  };

  for(const field of ['occasion', 'mood']){
    if(body[field] !== undefined){
      if(typeof body[field] !== 'string' || body[field].length > 120){
        return { error: `${field} must be a string of at most 120 characters` };
      }
      itinerary[field] = body[field];
    }
  }

  return { itinerary };
}

const getItinerary = async (req, res) =>{
  try{
    const { data, error } = await supabase
      .from('user_itineraries')
      .select('itinerary,updated_at')
      .eq('user_id', req.authUserId)
      .maybeSingle();

    if(error){
      throw error;
    }

    return res.status(200).json({
      success: true,
      itinerary: data ? data.itinerary : null,
      updated_at: data ? data.updated_at : null,
    });
  }
  catch(error){
    console.error("Get Itinerary Error ",error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

const saveItinerary = async (req, res) =>{
  const validation = validateItinerary(req.body);
  if(validation.error){
    return res.status(400).json({
      success: false,
      message: validation.error
    });
  }

  try{
    const { data, error } = await supabase
      .from('user_itineraries')
      .upsert({
        user_id: req.authUserId,
        itinerary: validation.itinerary,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' })
      .select('itinerary,updated_at')
      .single();

    if(error){
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Itinerary saved successfully",
      itinerary: data.itinerary,
      updated_at: data.updated_at,
    });
  }
  catch(error){
    console.error("Save Itinerary Error ",error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

const deleteItinerary = async (req, res) =>{
  try{
    const { error } = await supabase
      .from('user_itineraries')
      .delete()
      .eq('user_id', req.authUserId);

    if(error){
      throw error;
    }

    return res.status(200).json({
      success: true,
      message: "Itinerary cleared"
    });
  }
  catch(error){
    console.error("Delete Itinerary Error ",error.message);
    return res.status(500).json({
      success: false,
      message: "Internal Server Error"
    });
  }
};

module.exports = { getItinerary, saveItinerary, deleteItinerary };
