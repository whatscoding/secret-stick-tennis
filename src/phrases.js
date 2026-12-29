// Positions in cm, angles in degrees and time in ms from the string impact.
// The small numbers of hand-reviewed knots keep ownership of each plant
// unmistakable. Positive X is the hitting side, -Z faces the net.
// Body: hips XYZ, belt yaw, chest yaw, lean forward, bank.
// Foot: ankle ground mark XZ, toe heading, lift of the sole, heel pitch.
// Stroke: hand position from the pelvis, racket direction, guide hand from
// the pelvis and fraction held. The live solver fits a real ball at contact.
// Compact forehand cut. The front foot catches the weight, the spare
// arm clears the shot and the open face travels out and down. This is
// a common technical fallback for the unfilmed forehand pickups.
export const chip={
 hip:[
 [-526,-7,84,8,-18,-28,-14,0],[-401,1,82,5,-36,-59,-14,4],
 [-262,5,79,2,-47,-76,-14,6],[-150,6,78,0,-42,-74,-14,8],
 [-79,6,78,-2,-34,-59,-16,8],[0,5,81,-6,-21,-41,-16,7],
 [84,3,85,-11,-14,-25,-13,5],[181,0,88,-14,-4,-14,-11,3],
 [296,-1,89,-13,0,-5,-9,1],[425,-2,86,-6,0,3,-12,1],[586,0,84,0,0,0,-14,0]],
 left:[
 [-527,-36,1,12,0,0],[-379,-31,-7,-3,4,10],[-285,-23,-20,-29,7,12],
 [-186,-13,-33,-30,0,0],[241,-13,-33,-30,0,0],[392,-13,-33,-20,0,9],
 [495,-29,-14,-5,5,11],[579,-33,-2,12,0,0]],
 right:[
 [-529,30,14,-31,0,0],[-369,24,14,-69,0,0],[-125,24,14,-69,0,0],
 [4,24,14,-64,0,16],[161,24,14,-52,0,27],[315,25,13,-40,0,13],
 [458,29,8,-14,3,6],[584,34,0,-13,0,0]],
 stroke:[
 [-538,6,25,-43,.26,.81,-.48,0,33,-41,1],
 [-406,33,39,-36,.49,.84,.22,44,51,-35,.85],
 [-294,46,48,-25,.56,.74,.39,43,45,-35,.24],
 [-186,54,48,-12,.57,.62,.54,31,38,-43,0],
 [-113,57,43,-15,.62,.53,.58,18,33,-49,0],
 [-67,58,35,-22,.81,.26,.52,6,31,-51,0],
 [-31,56,22,-34,.95,.01,.31,-9,30,-50,0],
 [0,53,13,-50,.961,-.197,-.193,-22,30,-44,0],
 [49,44,6,-60,.837,-.31,-.44,-37,28,-35,0],
 [122,29,11,-68,.72,-.18,-.67,-49,25,-21,0],
 [204,15,16,-68,.65,.01,-.75,-61,24,-8,0],
 [292,9,25,-64,.64,.38,-.67,-61,24,-4,0],
 [380,13,31,-55,.53,.65,-.53,-46,26,-31,0],
 [487,14,29,-44,.37,.78,-.5,-13,35,-48,.46],
 [584,6,24,-42,.23,.84,-.49,0,34,-43,1]]
}
