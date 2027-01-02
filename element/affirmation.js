(() => {
const lines={
 coasts:["The shore is a meeting of worlds, land yielding to the endless motion of water.","Your choices lead toward the rhythm of the sea and the freedom of an open horizon.","I welcome the tide of life and make space for what comes next."],
 mountains:["The peaks rise above the noise, inviting you into a world of stillness and perspective.","Your choices point toward the grandeur of elevation and the quiet strength of the landscape.","I have room to rise, and I trust the quiet that calls me home."],
 forests:["Among the trees, the world moves to an older rhythm.","Your choices point toward the shelter and living texture of the forest.","I am rooted, and I give myself permission to grow."],
 deserts:["In the desert, the earth reveals its bones and the horizon opens wide.","Your choices point toward space, simplicity and the beauty of the spare landscape.","I release what I do not need, and find abundance in the open."],
 emerging:["In the living streets, every doorway opens onto another story.","Your choices point toward the energy and layered texture of everyday urban life.","I welcome the unexpected and find belonging in the movement of the world."],
 metros:["The city is a constellation of human possibility.","Your choices point toward the intensity and layered rhythms of urban life.","I find my own rhythm in the music of the many."],
 farms:["The land holds the patient wisdom of seasons and soil.","Your choices point toward cultivated earth and the spacious rhythm of rural life.","I honor the slow work of becoming, and trust what takes root."],
 frontiers:["At the edge of the familiar, the world opens into possibility.","Your choices point toward distance, independence and untamed space.","I welcome the unknown and find steadiness within myself."],
 industrial:["Even steel and weathered concrete hold a kind of poetry.","Your choices point toward the texture and unpolished character of working landscapes.","I honor what is real, unfinished and alive with possibility."],
 jungle:["The living world unfolds in layers of green, a thousand unseen rhythms.","Your choices point toward the abundance and immersive depth of tropical nature.","I belong to the living world, and welcome its richness."],
 plantations:["Rows of green reach toward the horizon, holding the quiet rhythm of cultivation.","Your choices point toward the patterns and warmth of cultivated landscapes.","I embrace patience, growth and the beauty of steady rhythms."],
 polar:["Ice holds a silence that seems to stretch beyond time.","Your choices point toward the luminous stillness and expansiveness of cold landscapes.","I make peace with the stillness, and find clarity in the open."],
 savanna:["The grasslands stretch beneath an immense sky, where the horizon meets the earth.","Your choices point toward the freedom and elemental simplicity of open landscapes.","I stand grounded beneath the sky, and welcome the space to be."],
 suburbs:["In the familiar rhythms of a neighborhood, ordinary life offers its own quiet grace.","Your choices point toward a balance of human presence, shelter and space.","I create a place of belonging, one small moment at a time."],
 villages:["Life moves at a human scale, with familiar paths and stories held close.","Your choices point toward the intimacy and texture of smaller communities.","I cultivate belonging and honor the beauty of everyday life."],
 waterborne:["Water carries the world in motion, reflecting the light of every passing moment.","Your choices point toward places shaped by water and their changing rhythms.","I move with life rather than against it, finding freedom in the flow."]
};
window.elementAffirmation=s=>((s.attributes.visible_neglect>.5||s.attributes.industrial_character>.7)?lines.industrial:lines[s.family_id]||lines.frontiers).join(' ');
})();
